/**
 * useNexusImport — Intelligent Data Import Engine
 *
 * Auto-detects whether a fetched payload is product data, review data, or both.
 * Normalizes, de-duplicates (by id), and merges into the correct localStorage store.
 *
 * Heuristic:
 *   Products: fields include basePrice | price | category | sku | stock
 *   Reviews:  fields include rating | reviewer | body | content | helpfulCount
 *   Both:     fields from each set detected simultaneously
 */
import { useCallback, useState } from "react";
import type { LocalProduct } from "@/types/product";
import type { ReviewItem } from "@/hooks/use-reviews";

export type DataType = "products" | "reviews" | "auto";
export type ImportStatus = "idle" | "fetching" | "parsing" | "merging" | "done" | "error";

export interface ImportResult {
  detectedType: "products" | "reviews" | "both";
  productsImported: number;
  reviewsMerged: number;
  totalInPayload: number;
  error?: string;
  timestamp: string;
}

/* ─── Auto-detect ──────────────────────────────────────────────────────────── */
function detectDataType(items: Record<string, unknown>[]): "products" | "reviews" | "both" {
  if (items.length === 0) return "products";
  const s = items[0];
  const isReview =
    "rating" in s || "reviewer" in s || "body" in s || "helpfulCount" in s || "content" in s;
  const isProduct =
    "basePrice" in s || "price" in s || "category" in s || "sku" in s || "stock" in s ||
    "categorySlug" in s || "shortDescription" in s;
  if (isReview && isProduct) return "both";
  if (isReview) return "reviews";
  return "products";
}

/* ─── Normalizers ──────────────────────────────────────────────────────────── */
function toProduct(
  raw: Record<string, unknown>,
  schemaMap: Record<string, string>,
  baseId: number,
  offset: number,
): LocalProduct | null {
  const m: Record<string, unknown> = { ...raw };
  for (const [ext, int] of Object.entries(schemaMap)) {
    if (ext in m && !(int in m)) m[int] = m[ext];
  }
  if (!m.name || (!m.basePrice && !m.price)) return null;
  return {
    id: m.id ? Number(m.id) : baseId + offset,
    name: String(m.name),
    slug: String(m.slug ?? String(m.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")),
    category: String(m.category ?? "Other"),
    categorySlug: String(m.categorySlug ?? m.category ?? "other"),
    shortDescription: String(m.shortDescription ?? m.description ?? ""),
    description: String(m.description ?? ""),
    basePrice: Number(m.basePrice ?? m.price ?? 0),
    salePrice: m.salePrice != null ? Number(m.salePrice) : null,
    stock: Number(m.stock ?? 0),
    sku: String(m.sku ?? `IMP-${Date.now()}-${offset}`),
    imageUrl: String(m.imageUrl ?? m.image ?? ""),
    badge: m.badge != null ? String(m.badge) : null,
    specs: Array.isArray(m.specs) ? (m.specs as Array<{ name: string; value: string }>) : [],
    variants: [],
    tags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
  };
}

function toReview(
  raw: Record<string, unknown>,
  baseId: number,
  offset: number,
): ReviewItem | null {
  const body = raw.body ?? raw.content ?? raw.text ?? raw.review;
  if (!body) return null;
  return {
    id: raw.id ? Number(raw.id) : baseId + offset,
    productId: raw.productId ? Number(raw.productId) : 0,
    rating: Math.min(5, Math.max(1, Number(raw.rating ?? 5))),
    title: String(raw.title ?? raw.headline ?? ""),
    body: String(body),
    reviewer: String(raw.reviewer ?? raw.author ?? raw.username ?? raw.name ?? "OPERATOR_IMPORT"),
    tier: String(raw.tier ?? raw.operatorTier ?? raw.rank ?? "BRONZE OPERATOR"),
    verified: Boolean(raw.verified ?? raw.purchaseVerified ?? false),
    photoUrl: raw.photoUrl ? String(raw.photoUrl) : null,
    helpfulCount: Number(raw.helpfulCount ?? raw.helpful ?? raw.upvotes ?? 0),
    unhelpfulCount: Number(raw.unhelpfulCount ?? raw.unhelpful ?? raw.downvotes ?? 0),
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
  };
}

/* ─── Merge helpers ────────────────────────────────────────────────────────── */
function mergeProducts(incoming: LocalProduct[]): number {
  const raw = localStorage.getItem("axiom_inventory");
  const existing: LocalProduct[] = raw ? (JSON.parse(raw) as LocalProduct[]) : [];
  const existingById = new Map(existing.map((p) => [p.id, p]));
  let merged = 0;
  for (const p of incoming) {
    existingById.set(p.id, p);
    merged++;
  }
  localStorage.setItem("axiom_inventory", JSON.stringify([...existingById.values()]));
  return merged;
}

function mergeReviews(incoming: ReviewItem[]): number {
  const raw = localStorage.getItem("axiom_reviews");
  const existing: ReviewItem[] = raw ? (JSON.parse(raw) as ReviewItem[]) : [];
  const existingIds = new Set(existing.map((r) => r.id));
  const newOnes = incoming.filter((r) => !existingIds.has(r.id));
  localStorage.setItem("axiom_reviews", JSON.stringify([...existing, ...newOnes]));
  return newOnes.length;
}

function maxId(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const arr = JSON.parse(raw) as Array<{ id: number }>;
    return arr.reduce((m, x) => Math.max(m, x.id ?? 0), 0);
  } catch {
    return 0;
  }
}

/* ─── Core import logic ────────────────────────────────────────────────────── */
function processPayload(
  arr: Record<string, unknown>[],
  dataType: DataType,
  schemaMap: Record<string, string>,
): Omit<ImportResult, "timestamp"> {
  const detected = dataType === "auto" ? detectDataType(arr) : dataType;
  let productsImported = 0;
  let reviewsMerged = 0;

  if (detected === "products" || detected === "both") {
    const base = maxId("axiom_inventory");
    const items = arr
      .map((r, i) => toProduct(r, schemaMap, base, i + 1))
      .filter(Boolean) as LocalProduct[];
    if (items.length > 0) productsImported = mergeProducts(items);
  }

  if (detected === "reviews" || detected === "both") {
    const base = maxId("axiom_reviews");
    const items = arr
      .map((r, i) => toReview(r, base, i + 1))
      .filter(Boolean) as ReviewItem[];
    if (items.length > 0) reviewsMerged = mergeReviews(items);
  }

  return {
    detectedType: detected,
    productsImported,
    reviewsMerged,
    totalInPayload: arr.length,
  };
}

/* ─── Hook ──────────────────────────────────────────────────────────────────── */
export function useNexusImport() {
  const [status, setStatus] = useState<ImportStatus>("idle");
  const [lastResult, setLastResult] = useState<ImportResult | null>(null);

  const importFromUrl = useCallback(
    async (
      url: string,
      dataType: DataType,
      authToken: string,
      schemaMap: Record<string, string>,
    ): Promise<ImportResult> => {
      setStatus("fetching");
      try {
        const headers: Record<string, string> = {};
        if (authToken) headers["Authorization"] = `Bearer ${authToken}`;
        const res = await fetch(url, { headers });
        if (!res.ok) throw new Error(`HTTP ${res.status} — ${res.statusText}`);
        setStatus("parsing");
        const json: unknown = await res.json();
        const arr: Record<string, unknown>[] = Array.isArray(json)
          ? (json as Record<string, unknown>[])
          : ((json as Record<string, unknown>).data ??
              (json as Record<string, unknown>).products ??
              (json as Record<string, unknown>).reviews ??
              (json as Record<string, unknown>).items ??
              []) as Record<string, unknown>[];
        setStatus("merging");
        const partial = processPayload(arr, dataType, schemaMap);
        const result: ImportResult = { ...partial, timestamp: new Date().toISOString() };
        setStatus("done");
        setLastResult(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err.message : "Unknown error";
        const result: ImportResult = {
          detectedType: "products",
          productsImported: 0,
          reviewsMerged: 0,
          totalInPayload: 0,
          error,
          timestamp: new Date().toISOString(),
        };
        setStatus("error");
        setLastResult(result);
        return result;
      }
    },
    [],
  );

  const importFromFile = useCallback(
    async (
      file: File,
      dataType: DataType,
      schemaMap: Record<string, string>,
    ): Promise<ImportResult> => {
      setStatus("parsing");
      try {
        const text = await file.text();
        const json: unknown = JSON.parse(text);
        const arr: Record<string, unknown>[] = Array.isArray(json)
          ? (json as Record<string, unknown>[])
          : ((json as Record<string, unknown>).data ??
              (json as Record<string, unknown>).products ??
              (json as Record<string, unknown>).reviews ??
              (json as Record<string, unknown>).items ??
              []) as Record<string, unknown>[];
        setStatus("merging");
        const partial = processPayload(arr, dataType, schemaMap);
        const result: ImportResult = { ...partial, timestamp: new Date().toISOString() };
        setStatus("done");
        setLastResult(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err.message : "JSON parse error";
        const result: ImportResult = {
          detectedType: "products",
          productsImported: 0,
          reviewsMerged: 0,
          totalInPayload: 0,
          error,
          timestamp: new Date().toISOString(),
        };
        setStatus("error");
        setLastResult(result);
        return result;
      }
    },
    [],
  );

  return { status, lastResult, importFromUrl, importFromFile };
}
