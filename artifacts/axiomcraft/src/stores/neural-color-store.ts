/**
 * Neural Color Store — Zustand singleton for NEURAL REACTION MODE.
 *
 * neuralReactionMode: if true, --glow-color is driven by the IntersectionObserver
 *   color extractor in Navbar.tsx instead of the static Color Profile selection.
 *
 * currentGlowColor / secondaryGlowColor: live hex colors used for ALL ambient
 *   glow CSS vars. Primary = center crop, secondary = top-right corner crop.
 *   Updated either by the theme store (when mode is OFF) or by the extractor.
 *
 * extractionCache: Map<src, {primary,secondary}> — prevents re-extraction when
 *   the user scrolls back up past an already-seen image.
 *
 * Persistence key: localStorage["axiom_ambient_active"]
 */
import { create } from "zustand";

const LS_KEY  = "axiom_ambient_active";
export const NEURAL_EV = "axiom-neural-updated";

function loadNeuralMode(): boolean {
  try { return localStorage.getItem(LS_KEY) === "true"; } catch { return false; }
}

/* ── Per-image extraction cache: keyed by img.src ─────────────────────── */
const extractionCache = new Map<string, { primary: string; secondary: string }>();

interface NeuralColorStore {
  neuralReactionMode:  boolean;
  currentGlowColor:    string;
  secondaryGlowColor:  string;
  setNeuralReactionMode: (active: boolean) => void;
  setCurrentGlowColor:   (hex: string)     => void;
  setCurrentGlowColors:  (primary: string, secondary: string) => void;
}

export const useNeuralColorStore = create<NeuralColorStore>((set) => ({
  neuralReactionMode:  loadNeuralMode(),
  currentGlowColor:    "#00F0FF",
  secondaryGlowColor:  "#003060",

  setNeuralReactionMode: (active) => {
    set({ neuralReactionMode: active });
    try { localStorage.setItem(LS_KEY, String(active)); } catch {}
    window.dispatchEvent(new CustomEvent(NEURAL_EV));
  },

  setCurrentGlowColor: (hex) => set({ currentGlowColor: hex }),

  setCurrentGlowColors: (primary, secondary) =>
    set({ currentGlowColor: primary, secondaryGlowColor: secondary }),
}));

/* ── Color-extraction helpers (used by Navbar.tsx) ─────────────────────── */

/** Perceived brightness 0–255 (ITU-R BT.601) */
export function perceivedBrightness(r: number, g: number, b: number): number {
  return (r * 299 + g * 587 + b * 114) / 1000;
}

/** Clamp extracted color: dim if >85 % bright, boost if very dark (+20 %) */
export function safetyClamp(r: number, g: number, b: number): [number, number, number] {
  const bright = perceivedBrightness(r, g, b);
  const factor = bright > 217               // >85 % of 255
    ? 217 / bright                          // dim to cap
    : bright < 30                           // near-black
      ? 1.2                                 // boost +20 %
      : 1;
  return [
    Math.min(255, Math.round(r * factor)),
    Math.min(255, Math.round(g * factor)),
    Math.min(255, Math.round(b * factor)),
  ];
}

/** rgb components → hex string */
export function rgbToHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2,"0")}${g.toString(16).padStart(2,"0")}${b.toString(16).padStart(2,"0")}`;
}

/**
 * Sample two spatial regions of an image and return { primary, secondary }.
 * - primary   = center 50×50 crop   (most visually prominent zone)
 * - secondary = top-right 50×50 crop (gives gradient contrast)
 *
 * Results are cached in `extractionCache` keyed by src — calling again with
 * the same URL resolves instantly without touching the canvas API.
 * Returns null on any CORS / canvas error.
 */
export function extractDominantColors(
  src: string,
): Promise<{ primary: string; secondary: string } | null> {
  if (extractionCache.has(src)) return Promise.resolve(extractionCache.get(src)!);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width  = 50;
        canvas.height = 50;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(null); return; }

        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const px = 2500; // 50 × 50

        /* ── Region 1: center crop → primary color ────────────────── */
        const sx1 = Math.max(0, (W - 50) / 2);
        const sy1 = Math.max(0, (H - 50) / 2);
        ctx.drawImage(img, sx1, sy1, 50, 50, 0, 0, 50, 50);
        const d1 = ctx.getImageData(0, 0, 50, 50).data;
        let r1 = 0, g1 = 0, b1 = 0;
        for (let i = 0; i < d1.length; i += 4) { r1 += d1[i]; g1 += d1[i+1]; b1 += d1[i+2]; }
        const [pr, pg, pb] = safetyClamp(Math.round(r1/px), Math.round(g1/px), Math.round(b1/px));
        const primary = rgbToHex(pr, pg, pb);

        /* ── Region 2: top-right corner → secondary color ─────────── */
        const sx2 = Math.max(0, W - 50);
        ctx.clearRect(0, 0, 50, 50);
        ctx.drawImage(img, sx2, 0, 50, 50, 0, 0, 50, 50);
        const d2 = ctx.getImageData(0, 0, 50, 50).data;
        let r2 = 0, g2 = 0, b2 = 0;
        for (let i = 0; i < d2.length; i += 4) { r2 += d2[i]; g2 += d2[i+1]; b2 += d2[i+2]; }
        const [sr, sg, sb] = safetyClamp(Math.round(r2/px), Math.round(g2/px), Math.round(b2/px));
        const secondary = rgbToHex(sr, sg, sb);

        const result = { primary, secondary };
        extractionCache.set(src, result);
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Parse a hex color string to { r, g, b } numbers */
export function hexToRgbParts(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16) || 0,
    g: parseInt(h.slice(2, 4), 16) || 0,
    b: parseInt(h.slice(4, 6), 16) || 0,
  };
}
