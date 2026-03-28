/**
 * useAxiomData — CIRCUIT BREAKER FETCH PROTOCOL
 *
 * Logic flow:
 *   IF LOCAL mode  → serve axiom_local_core immediately
 *   IF REMOTE mode →
 *     1. Serve TTL cache instantly (if not stale) while re-fetching in background
 *     2. Fetch primary URL with 3000ms AbortController timeout
 *     3. On failure → try fallback URL
 *     4. On double failure → trip Circuit Breaker, revert to axiom_local_core
 *
 * Validation: filters items missing id, name, or basePrice (or mapped equivalent).
 * Auto-polling: re-runs every 60s if liveSyncEnabled is true.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import type { LocalProduct } from "@/types/product";
import { readTitanCore, ensureTitanCore, migrateSalePricesV2 } from "@/lib/titan-core";
import {
  loadNexusConfig,
  readRemoteCache,
  writeRemoteCache,
  useNexusStore,
  type NexusConfig,
} from "@/stores/nexus-store";
import { useToast } from "@/hooks/use-toast";

const FETCH_TIMEOUT_MS = 3000;

/* ─── Schema mapper ─────────────────────────────────────────────────────── */
function applySchemaMap(
  raw: Record<string, unknown>[],
  schemaMap: Record<string, string>,
): Record<string, unknown>[] {
  return raw.map((item) => {
    const mapped: Record<string, unknown> = { ...item };
    for (const [externalKey, internalKey] of Object.entries(schemaMap)) {
      if (externalKey in item && !(internalKey in item)) {
        mapped[internalKey] = item[externalKey];
      }
    }
    return mapped;
  });
}

/* ─── Validator ──────────────────────────────────────────────────────────── */
function validateItems(raw: unknown[]): LocalProduct[] {
  return raw
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        "id" in (item as object) &&
        "name" in (item as object) &&
        ("basePrice" in (item as object) || "price" in (item as object)),
    )
    .map((item) => {
      const r = item as Record<string, unknown>;
      const base: LocalProduct = {
        id: Number(r.id),
        name: String(r.name),
        slug: String(r.slug ?? String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-")),
        category: String(r.category ?? "Other"),
        categorySlug: String(r.categorySlug ?? r.category ?? "other"),
        shortDescription: String(r.shortDescription ?? r.description ?? ""),
        description: String(r.description ?? ""),
        basePrice: Number(r.basePrice ?? r.price ?? 0),
        salePrice: r.salePrice != null ? Number(r.salePrice) : null,
        stock: Number(r.stock ?? 0),
        sku: String(r.sku ?? `EXT-${r.id}`),
        imageUrl: String(r.imageUrl ?? r.image ?? ""),
        badge: r.badge != null ? String(r.badge) : null,
        specs: Array.isArray(r.specs)
          ? (r.specs as Array<{ name: string; value: string }>)
          : [],
        variants: [],
        tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
      };
      return base;
    });
}

/* ─── Fetch with timeout ─────────────────────────────────────────────────── */
async function fetchWithTimeout(
  url: string,
  token: string,
  timeoutMs: number,
): Promise<LocalProduct[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const arr: unknown[] = Array.isArray(json) ? json : json.data ?? json.products ?? [];
    return arr as LocalProduct[];
  } finally {
    clearTimeout(timer);
  }
}

/* ─── Main hook ──────────────────────────────────────────────────────────── */
export interface UseAxiomDataResult {
  products: LocalProduct[];
  isLoading: boolean;
  status: "idle" | "loading" | "remote" | "cache" | "local";
  refresh: () => Promise<void>;
}

export function useAxiomData(): UseAxiomDataResult {
  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const { setStatus, status } = useNexusStore();
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  /**
   * loadLocal — Single Source of Truth
   *
   * axiom_inventory is the canonical product database.
   * On first boot it is seeded from the 151-item TITAN catalog so the
   * full catalog is visible immediately. All Dashboard CRUD then operates
   * on that same key: adds appear, deletes disappear, edits propagate.
   *
   * In REMOTE mode the API replaces this entirely (handled by refresh()).
   */
  const loadLocal = useCallback((): LocalProduct[] => {
    /* One-time migration: backfill sale prices from updated titan-core */
    migrateSalePricesV2();

    try {
      const raw = localStorage.getItem("axiom_inventory");
      if (raw) {
        const parsed: unknown[] = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return validateItems(parsed);
        }
      }
    } catch {}

    /* First boot — seed axiom_inventory from full TITAN catalog */
    const seed = ensureTitanCore();
    try {
      localStorage.setItem("axiom_inventory", JSON.stringify(seed));
    } catch {}
    return seed;
  }, []);

  const tripBreaker = useCallback(
    (reason: string) => {
      toast({
        title: "[!] REMOTE UPLINK SEVERED",
        description: `INITIATING LOCAL FALLBACK — ${reason}`,
        variant: "destructive",
        duration: 5000,
      });
      const local = loadLocal();
      if (mountedRef.current) {
        setProducts(local);
        setStatus("local");
      }
    },
    [loadLocal, setStatus, toast],
  );

  const fetchRemote = useCallback(
    async (cfg: NexusConfig, background = false): Promise<void> => {
      if (!background && mountedRef.current) setStatus("loading");

      let raw: unknown[] = [];
      let fetchedFromRemote = false;

      try {
        raw = await fetchWithTimeout(cfg.primaryUrl, cfg.authToken, FETCH_TIMEOUT_MS);
        fetchedFromRemote = true;
      } catch (primaryErr) {
        if (cfg.fallbackUrl) {
          try {
            raw = await fetchWithTimeout(cfg.fallbackUrl, cfg.authToken, FETCH_TIMEOUT_MS);
            fetchedFromRemote = true;
          } catch {
            // both failed
          }
        }
      }

      if (fetchedFromRemote && raw.length > 0) {
        const mapped = applySchemaMap(
          raw as Record<string, unknown>[],
          cfg.schemaMap,
        );
        const validated = validateItems(mapped);
        writeRemoteCache(validated);
        if (mountedRef.current) {
          setProducts(validated);
          setStatus("remote");
        }
      } else {
        const cached = readRemoteCache<LocalProduct[]>();
        if (cached) {
          if (mountedRef.current) {
            setProducts(cached.data);
            setStatus("cache");
          }
          if (!background) {
            tripBreaker("Using stale remote cache.");
          }
        } else {
          tripBreaker("No cache available. Serving Local Core.");
        }
      }
    },
    [tripBreaker, setStatus],
  );

  const refresh = useCallback(async () => {
    if (mountedRef.current) setIsLoading(true);
    const cfg = loadNexusConfig();
    ensureTitanCore();

    if (cfg.mode === "local") {
      const local = loadLocal();
      if (mountedRef.current) {
        setProducts(local);
        setStatus("local");
        setIsLoading(false);
      }
      return;
    }

    // REMOTE mode: serve cache instantly then refresh in background
    const cached = readRemoteCache<LocalProduct[]>();
    if (cached && !cached.stale) {
      if (mountedRef.current) {
        setProducts(cached.data);
        setStatus("cache");
        setIsLoading(false);
      }
      // background refresh
      fetchRemote(cfg, true).catch(() => {});
      return;
    }

    // no fresh cache — fetch now
    await fetchRemote(cfg, false);
    if (mountedRef.current) setIsLoading(false);
  }, [fetchRemote, loadLocal, setStatus]);

  /* ─── Initial load ───────────────────────────────────────────────────── */
  useEffect(() => {
    mountedRef.current = true;
    refresh();
    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  /* ─── Auto-polling ───────────────────────────────────────────────────── */
  useEffect(() => {
    const cfg = loadNexusConfig();
    if (cfg.mode !== "remote" || !cfg.liveSyncEnabled) return;
    pollingRef.current = setInterval(() => {
      fetchRemote(cfg, true).catch(() => {});
    }, 60_000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [fetchRemote]);

  return { products, isLoading, status, refresh };
}
