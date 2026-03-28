/**
 * useLogistics — RESOURCE LOGISTICS CALCULATION ENGINE v2
 *
 * Formula (in order):
 *  1. Bulk discount  — if itemCount > bulkDiscountThreshold: subtract % from subtotal
 *  2. Delivery fee   — 0 if pickup OR discountedSubtotal >= freeDeliveryThreshold
 *  3. Tax            — applied to (discountedSubtotal + deliveryFee)
 *  4. Total          — discountedSubtotal + deliveryFee + taxAmount
 *
 * Currency-aware: all USD amounts flow through Exchange Nexus formatPrice().
 * Reactivity: listens to localStorage "storage" events from Dashboard saves.
 *
 * localStorage key: axiom_logistics
 */
import { useState, useEffect, useCallback } from "react";
import { useLocalizationStore } from "@/stores/localization-store";

/* ─── Types ────────────────────────────────────────────────────────────── */
export interface LogisticsConfig {
  deliveryFee: number;
  taxEnabled: boolean;
  taxRate: number;
  taxType: "fixed" | "percent";
  deliveryLabel: string;
  pickupLabel: string;
  freeDeliveryThreshold: number;
  bulkDiscountPercent: number;
  bulkDiscountThreshold: number;
}

export interface LogisticsCalc {
  subtotal: number;
  discountedSubtotal: number;
  bulkDiscount: number;
  deliveryFee: number;
  isFreeDelivery: boolean;
  isBulkDiscount: boolean;
  taxAmount: number;
  total: number;
}

/* ─── Defaults ─────────────────────────────────────────────────────────── */
export const DEFAULT_LOGISTICS: LogisticsConfig = {
  deliveryFee: 15,
  taxEnabled: false,
  taxRate: 0,
  taxType: "percent",
  deliveryLabel: "Delivery",
  pickupLabel: "Pick Up",
  freeDeliveryThreshold: 0,
  bulkDiscountPercent: 0,
  bulkDiscountThreshold: 5,
};

const LS_KEY = "axiom_logistics";

/* ─── Loader / saver ───────────────────────────────────────────────────── */
export function loadLogisticsConfig(): LogisticsConfig {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { ...DEFAULT_LOGISTICS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_LOGISTICS };
}

export function saveLogisticsConfig(cfg: LogisticsConfig): void {
  localStorage.setItem(LS_KEY, JSON.stringify(cfg));
}

/* ─── Audit log helper ─────────────────────────────────────────────────── */
export function appendLogisticsAudit(cfg: LogisticsConfig): void {
  try {
    const LS_AUDIT = "axiom_audit_log";
    const raw = localStorage.getItem(LS_AUDIT);
    const log: object[] = raw ? JSON.parse(raw) : [];
    log.unshift({
      timestamp: new Date().toISOString(),
      actor: "admin",
      action: "logistics_config_saved",
      snapshot: cfg,
    });
    localStorage.setItem(LS_AUDIT, JSON.stringify(log.slice(0, 500)));
  } catch {}
}

/* ─── Hook ─────────────────────────────────────────────────────────────── */
export function useLogistics() {
  const [config, setConfig] = useState<LogisticsConfig>(loadLogisticsConfig);
  const { formatPrice } = useLocalizationStore();

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LS_KEY) setConfig(loadLogisticsConfig());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const calculate = useCallback(
    (subtotal: number, method: "delivery" | "pickup", itemCount = 0): LogisticsCalc => {
      /* 1. Bulk discount */
      const isBulkDiscount =
        config.bulkDiscountPercent > 0 &&
        config.bulkDiscountThreshold > 0 &&
        itemCount > config.bulkDiscountThreshold;
      const bulkDiscount = isBulkDiscount
        ? subtotal * (config.bulkDiscountPercent / 100)
        : 0;
      const discountedSubtotal = Math.max(0, subtotal - bulkDiscount);

      /* 2. Free delivery threshold (evaluated against discounted subtotal) */
      const threshold = config.freeDeliveryThreshold;
      const isFreeDelivery = threshold > 0 && discountedSubtotal >= threshold;
      const deliveryFee =
        method === "delivery" && !isFreeDelivery ? config.deliveryFee : 0;

      /* 3. Tax base = discounted subtotal + delivery */
      const base = discountedSubtotal + deliveryFee;
      const taxAmount = config.taxEnabled
        ? config.taxType === "percent"
          ? base * (config.taxRate / 100)
          : config.taxRate
        : 0;

      return {
        subtotal,
        discountedSubtotal,
        bulkDiscount,
        deliveryFee,
        isFreeDelivery,
        isBulkDiscount,
        taxAmount,
        total: base + taxAmount,
      };
    },
    [config]
  );

  return { config, calculate, formatPrice };
}
