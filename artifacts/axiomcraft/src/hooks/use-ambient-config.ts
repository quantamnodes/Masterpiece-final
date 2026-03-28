/**
 * useAmbientConfig — Atmospheric navbar glow settings hook
 *
 * Controls the ambient glow / breathing light effect on the Navbar.
 * Persisted to localStorage["axiom_ambient_config"].
 * Re-syncs across instances via "axiom-ambient-updated" window event.
 */
import { useState, useEffect } from "react";

/* ─── Types ────────────────────────────────────────────────────────────── */
export interface AmbientConfig {
  enabled: boolean;
  intensity: number;   // 0–100 %  — glow brightness
  pulseSpeed: number;  // 0–100 %  — breathing frequency (0 = slowest, 100 = fastest)
}

/* ─── Defaults ─────────────────────────────────────────────────────────── */
export const DEFAULT_AMBIENT_CONFIG: AmbientConfig = {
  enabled:    false,
  intensity:  70,
  pulseSpeed: 35,
};

const LS_KEY = "axiom_ambient_config";
const EV_KEY = "axiom-ambient-updated";

/* ─── Helpers ───────────────────────────────────────────────────────────── */
export function loadAmbientConfig(): AmbientConfig {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AmbientConfig>;
      return { ...DEFAULT_AMBIENT_CONFIG, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_AMBIENT_CONFIG };
}

export function saveAmbientConfig(config: AmbientConfig): void {
  localStorage.setItem(LS_KEY, JSON.stringify(config));
  window.dispatchEvent(new Event(EV_KEY));
}

/* ─── Hook ──────────────────────────────────────────────────────────────── */
export function useAmbientConfig(): [AmbientConfig, (next: AmbientConfig) => void] {
  const [config, setConfig] = useState<AmbientConfig>(loadAmbientConfig);

  useEffect(() => {
    const sync = () => setConfig(loadAmbientConfig());
    window.addEventListener("storage", sync);
    window.addEventListener(EV_KEY, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(EV_KEY, sync);
    };
  }, []);

  const setAndSave = (next: AmbientConfig) => {
    setConfig(next);
    saveAmbientConfig(next);
  };

  return [config, setAndSave];
}

/* ─── Speed mapping ─────────────────────────────────────────────────────── */
// pulseSpeed 0 → 6 s (slow breath), 100 → 0.8 s (rapid pulse)
export function pulseSpeedToDuration(speed: number): string {
  const seconds = 6 - (speed / 100) * 5.2;
  return `${seconds.toFixed(2)}s`;
}
