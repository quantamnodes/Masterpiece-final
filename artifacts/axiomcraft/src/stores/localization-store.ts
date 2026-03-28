/**
 * Localization store — V19 GLOBAL EXCHANGE NEXUS
 * Hybrid-Offline currency system. Fully offline-first (no backend required).
 *
 * Module 1 — CURRENCY SEED: Top 10 currencies, rates vs 1 USD, hardcoded baseline.
 * Module 2 — 72-HOUR SILENT UPLINK: fires a free public API fetch if data is stale.
 * Module 3 — GLOBAL CONVERSION: formatPrice() converts any USD amount to selected currency.
 *
 * localStorage key: axiom_currency_data  → { rates, lastUpdated }
 * Zustand persisted key: axiomcraft-localization → { currency }
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

/* ─── V19 Seed: Top 10 currencies, rates relative to 1 USD ────────────────── */
export interface CurrencyInfo {
  symbol:   string;
  name:     string;
  rate:     number;
  flag:     string;
  decimals: number;
}

export const CURRENCY_SEED: Record<string, CurrencyInfo> = {
  USD: { symbol: "$",   name: "US Dollar",          flag: "🇺🇸", rate: 1,      decimals: 2 },
  EUR: { symbol: "€",   name: "Euro",               flag: "🇪🇺", rate: 0.92,   decimals: 2 },
  GBP: { symbol: "£",   name: "British Pound",      flag: "🇬🇧", rate: 0.79,   decimals: 2 },
  JPY: { symbol: "¥",   name: "Japanese Yen",       flag: "🇯🇵", rate: 149.5,  decimals: 0 },
  CAD: { symbol: "CA$", name: "Canadian Dollar",    flag: "🇨🇦", rate: 1.36,   decimals: 2 },
  AUD: { symbol: "A$",  name: "Australian Dollar",  flag: "🇦🇺", rate: 1.53,   decimals: 2 },
  CHF: { symbol: "Fr",  name: "Swiss Franc",        flag: "🇨🇭", rate: 0.90,   decimals: 2 },
  CNY: { symbol: "¥",   name: "Chinese Yuan",       flag: "🇨🇳", rate: 7.24,   decimals: 2 },
  INR: { symbol: "₹",   name: "Indian Rupee",       flag: "🇮🇳", rate: 83.2,   decimals: 2 },
  BDT: { symbol: "৳",   name: "Bangladeshi Taka",   flag: "🇧🇩", rate: 110,    decimals: 2 },
};

/* ─── Storage ───────────────────────────────────────────────────────────────── */
const LS_KEY             = "axiom_currency_data";
const UPLINK_INTERVAL_MS = 72 * 60 * 60 * 1000; // 72 hours
const UPLINK_URL         = "https://open.er-api.com/v6/latest/USD";

interface CurrencyData {
  rates:       Record<string, CurrencyInfo>;
  lastUpdated: number;
}

function loadFromStorage(): CurrencyData {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as CurrencyData;
  } catch {}
  return { rates: CURRENCY_SEED, lastUpdated: 0 };
}

function saveToStorage(data: CurrencyData) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch {}
}

/* ─── Store interface ────────────────────────────────────────────────────── */
interface LocalizationState {
  currency:     string;
  rates:        Record<string, CurrencyInfo>;
  lastUpdated:  number;
  isLoaded:     boolean;
  syncStatus:   "idle" | "syncing" | "synced" | "failed";
  setCurrency:  (code: string) => void;
  loadRates:    () => Promise<void>;
  forceUpdate:  () => Promise<void>;
  formatPrice:  (usdAmount: number) => string;
  bdtTooltip:   (usdAmount: number) => string;
  detectFromIp: () => Promise<void>;
}

/* ─── Silent uplink helper ──────────────────────────────────────────────── */
async function doUplink(
  set: (p: Partial<LocalizationState>) => void
): Promise<boolean> {
  set({ syncStatus: "syncing" });
  try {
    const res = await fetch(UPLINK_URL, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error("non-200");
    const json = await res.json() as { result: string; rates: Record<string, number> };
    if (json.result !== "success") throw new Error("bad-result");

    const live = json.rates as Record<string, number>;
    const updated: Record<string, CurrencyInfo> = {};
    for (const [code, seed] of Object.entries(CURRENCY_SEED)) {
      updated[code] = { ...seed, rate: live[code] ?? seed.rate };
    }

    const data: CurrencyData = { rates: updated, lastUpdated: Date.now() };
    saveToStorage(data);
    set({ rates: updated, lastUpdated: data.lastUpdated, syncStatus: "synced" });
    return true;
  } catch {
    const fallback = loadFromStorage();
    set({ syncStatus: "failed", rates: fallback.rates });
    return false;
  }
}

/* ─── Store ─────────────────────────────────────────────────────────────── */
const _initial = loadFromStorage();

export const useLocalizationStore = create<LocalizationState>()(
  persist(
    (set, get) => ({
      currency:    "BDT",
      rates:       _initial.rates,
      lastUpdated: _initial.lastUpdated,
      isLoaded:    false,
      syncStatus:  "idle" as const,

      setCurrency: (code) => set({ currency: code }),

      loadRates: async () => {
        if (!get().isLoaded) {
          const stored = loadFromStorage();
          set({ rates: stored.rates, lastUpdated: stored.lastUpdated, isLoaded: true });
        }
        /* Module 2 — trigger silent uplink if stale or never synced */
        const age = Date.now() - get().lastUpdated;
        if (age >= UPLINK_INTERVAL_MS || get().lastUpdated === 0) {
          doUplink(set); /* fire-and-forget */
        }
      },

      /* Spice 3 / Admin — FORCE CURRENCY UPDATE */
      forceUpdate: async () => {
        return doUplink(set);
      },

      /* Module 3 — Global conversion with locale-aware formatting */
      formatPrice: (usdAmount: number) => {
        const { currency, rates } = get();
        const info = rates[currency] ?? CURRENCY_SEED[currency] ?? CURRENCY_SEED.USD;
        const converted = usdAmount * info.rate;
        try {
          /* Spice 9 — Smart decimals: zero for high-value currencies */
          return new Intl.NumberFormat("en-US", {
            style:                 "currency",
            currency,
            minimumFractionDigits: info.decimals,
            maximumFractionDigits: info.decimals,
          }).format(converted);
        } catch {
          return `${info.symbol}${converted.toFixed(info.decimals)}`;
        }
      },

      /* Spice 8 — BDT tooltip: always shows original taka value */
      bdtTooltip: (usdAmount: number) => {
        const taka = usdAmount * 110;
        return `Original: ৳${taka.toFixed(0)}`;
      },

      detectFromIp: async () => { /* no-op: fully offline */ },
    }),
    {
      name:       "axiomcraft-localization",
      partialize: (state) => ({ currency: state.currency }),
    }
  )
);
