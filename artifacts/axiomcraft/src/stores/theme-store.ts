import { create } from "zustand";

export type VibeTheme = "cyan" | "amber" | "red" | "white";

interface ThemeVars { primary: string; ring: string; }

export const VIBE_THEMES: Record<VibeTheme, ThemeVars & { label: string; hex: string }> = {
  cyan:  { label: "CYAN",  hex: "#00F0FF", primary: "186 100% 50%", ring: "186 100% 50% / 0.3" },
  amber: { label: "AMBER", hex: "#F0A000", primary: "38 100% 47%",  ring: "38 100% 47% / 0.3"  },
  red:   { label: "RED",   hex: "#F04444", primary: "0 85% 60%",    ring: "0 85% 60% / 0.3"    },
  white: { label: "WHITE", hex: "#E0E0E0", primary: "0 0% 88%",     ring: "0 0% 88% / 0.3"     },
};

const LS_KEY = "axiom_vibe_theme";

function applyTheme(theme: VibeTheme) {
  const t = VIBE_THEMES[theme];
  const root = document.documentElement;
  root.style.setProperty("--primary", t.primary);
  root.style.setProperty("--ring", t.ring);
  /* --glow-color drives every box-shadow, text-shadow, and gradient
     glow effect across the site via color-mix() in the CSS */
  root.style.setProperty("--glow-color", t.hex);
}

interface ThemeStore {
  theme: VibeTheme;
  setTheme: (t: VibeTheme) => void;
  init: () => void;
}

export const useThemeStore = create<ThemeStore>((set) => ({
  theme: "cyan",
  setTheme: (t) => {
    set({ theme: t });
    localStorage.setItem(LS_KEY, t);
    applyTheme(t);
  },
  init: () => {
    const saved = (localStorage.getItem(LS_KEY) ?? "cyan") as VibeTheme;
    const valid = Object.keys(VIBE_THEMES).includes(saved) ? saved : "cyan";
    set({ theme: valid });
    applyTheme(valid);
  },
}));
