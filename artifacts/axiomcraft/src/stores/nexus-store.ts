/**
 * NEXUS Store — global data-source status shared between
 * useAxiomData (producer), Navbar status dot (consumer), and
 * the Nexus Routing dashboard panel.
 */
import { create } from "zustand";
import type { DataType } from "@/hooks/use-nexus-import";

export type NexusStatus = "idle" | "loading" | "remote" | "cache" | "local";

/* ─── Data Source (per-source config) ───────────────────────────────────────── */
export interface NexusDataSource {
  id: string;
  label: string;
  type: DataType;
  url: string;
  authToken: string;
  lastImportedAt: string | null;
  lastImportCount: number;
  lastError: string | null;
}

/* ─── Top-level config ───────────────────────────────────────────────────────── */
export interface NexusConfig {
  mode: "local" | "remote";
  primaryUrl: string;
  fallbackUrl: string;
  authToken: string;
  schemaMap: Record<string, string>;
  liveSyncEnabled: boolean;
  dataSources: NexusDataSource[];
}

export const LS_NEXUS_CONFIG = "axiom_nexus_config";
export const LS_REMOTE_CACHE = "axiom_remote_cache";

export const DEFAULT_CONFIG: NexusConfig = {
  mode: "local",
  primaryUrl: "",
  fallbackUrl: "",
  authToken: "",
  schemaMap: { productName: "name", productPrice: "basePrice", productId: "id" },
  liveSyncEnabled: false,
  dataSources: [],
};

interface NexusStore {
  status: NexusStatus;
  pingHistory: number[];
  setStatus: (s: NexusStatus) => void;
  addPing: (ms: number) => void;
}

export const useNexusStore = create<NexusStore>((set) => ({
  status: "idle",
  pingHistory: [],
  setStatus: (s) => set({ status: s }),
  addPing: (ms) =>
    set((state) => ({
      pingHistory: [...state.pingHistory.slice(-4), ms],
    })),
}));

/* ─── Config helpers ─────────────────────────────────────────────────────── */

export function loadNexusConfig(): NexusConfig {
  try {
    const raw = localStorage.getItem(LS_NEXUS_CONFIG);
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_CONFIG;
}

export function saveNexusConfig(cfg: NexusConfig): void {
  localStorage.setItem(LS_NEXUS_CONFIG, JSON.stringify(cfg));
}

/* ─── Remote cache helpers ───────────────────────────────────────────────── */

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const TTL_MS = 5 * 60 * 1000; // 5 minutes

export function readRemoteCache<T>(): { data: T; stale: boolean } | null {
  try {
    const raw = localStorage.getItem(LS_REMOTE_CACHE);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    return { data: entry.data, stale: Date.now() - entry.ts > TTL_MS };
  } catch {
    return null;
  }
}

export function writeRemoteCache<T>(data: T): void {
  const entry: CacheEntry<T> = { data, ts: Date.now() };
  localStorage.setItem(LS_REMOTE_CACHE, JSON.stringify(entry));
}
