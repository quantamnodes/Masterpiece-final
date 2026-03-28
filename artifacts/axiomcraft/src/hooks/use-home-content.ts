/**
 * useHomeContent — Home Editor data hook
 *
 * Single source of truth for all editable text and visuals on the homepage.
 * Persisted to localStorage["axiom_home_content"].
 * Re-syncs across hook instances via "axiom-home-updated" event.
 */
import { useState, useEffect } from "react";

/* ─── Types ────────────────────────────────────────────────────────────── */
export interface HomeStat {
  target: number;
  suffix: string;
  label: string;
}

export interface BentoCell {
  title: string;
  subtitle: string;
  imageKey: string;  // SectionBgId
  link: string;
}

export type FeaturedFilter =
  | "newest"
  | "discounted"
  | "premium"
  | "budget"
  | "featured"
  | "complete-builds";

export interface NavbarAppearance {
  topOpacity: number;      // 0–100 %, background opacity at top of page
  scrolledOpacity: number; // 0–100 %, background opacity when scrolled
  blurAmount: number;      // 0–32 px, backdrop-filter blur amount
  hideBackground: boolean; // completely remove background fill in all states
  hideBackdrop: boolean;   // remove backdrop-filter blur layer
}

export interface HomeContent {
  manifesto: {
    phrases: string[];
  };
  hero: {
    badgeText: string;
    headlineLine1: string;
    headlineAccent: string;
    subline: string;
    primaryCta: string;
    secondaryCta: string;
    heroBg: string;
  };
  bento: {
    heading: string;
    subheading: string;
    cells: [BentoCell, BentoCell, BentoCell];
  };
  featured: {
    heading: string;
    subheading: string;
    filter: FeaturedFilter;
  };
  stats: [HomeStat, HomeStat, HomeStat, HomeStat];
  navbar: NavbarAppearance;
}

/* ─── Defaults ─────────────────────────────────────────────────────────── */
export const DEFAULT_HOME_CONTENT: HomeContent = {
  manifesto: {
    phrases: [
      "ZERO BOTTLENECKS",
      "ABSOLUTE POWER",
      "ENGINEERED PRECISION",
      "MAXIMUM THROUGHPUT",
      "RENDER AT LIGHT SPEED",
    ],
  },
  hero: {
    badgeText: "Next-Gen Architecture Available",
    headlineLine1: "Architecture of",
    headlineAccent: "Tomorrow.",
    subline:
      "Engineered for those who refuse compromise. Absolute power. Zero bottlenecks. Render at the speed of thought.",
    primaryCta: "Initialize Setup",
    secondaryCta: "Explore GPUs",
    heroBg: "gpu-fan",
  },
  bento: {
    heading: "Hardware Matrix",
    subheading: "SELECT COMPONENT PROTOCOL",
    cells: [
      {
        title: "Graphics Processors",
        subtitle: "Visual simulation rendering engines.",
        imageKey: "gpu-photo",
        link: "/products?category=gpus",
      },
      {
        title: "Logic Cores",
        subtitle: "Central processing units.",
        imageKey: "cpu-photo",
        link: "/products?category=cpus",
      },
      {
        title: "Mainboards",
        subtitle: "System foundations.",
        imageKey: "dark-glow",
        link: "/products?category=motherboards",
      },
    ],
  },
  featured: {
    heading: "New Acquisitions",
    subheading: "LATEST HARDWARE DROPS",
    filter: "newest",
  },
  stats: [
    { target: 50000, suffix: "+",     label: "Units Deployed" },
    { target: 999,   suffix: "%",     label: "Uptime Reliability" },
    { target: 247,   suffix: "",      label: "Protocol Support" },
    { target: 5,     suffix: "-Year", label: "Hardware Warranty" },
  ],
  navbar: {
    topOpacity:      30,
    scrolledOpacity: 80,
    blurAmount:      12,
    hideBackground:  false,
    hideBackdrop:    false,
  },
};

const LS_KEY = "axiom_home_content";
const EV_KEY = "axiom-home-updated";

/* ─── Loader / saver ───────────────────────────────────────────────────── */
export function loadHomeContent(): HomeContent {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<HomeContent>;
      const defaultCells = DEFAULT_HOME_CONTENT.bento.cells;
      return {
        manifesto: {
          phrases: parsed.manifesto?.phrases?.length
            ? parsed.manifesto.phrases
            : DEFAULT_HOME_CONTENT.manifesto.phrases,
        },
        hero:  { ...DEFAULT_HOME_CONTENT.hero,     ...parsed.hero },
        bento: {
          ...DEFAULT_HOME_CONTENT.bento,
          ...parsed.bento,
          cells: (parsed.bento?.cells ?? defaultCells).map((c, i) => ({
            ...defaultCells[i], ...c,
          })) as HomeContent["bento"]["cells"],
        },
        featured: { ...DEFAULT_HOME_CONTENT.featured, ...parsed.featured },
        stats: (parsed.stats ?? DEFAULT_HOME_CONTENT.stats).map((s, i) => ({
          ...DEFAULT_HOME_CONTENT.stats[i], ...s,
        })) as HomeContent["stats"],
        navbar: { ...DEFAULT_HOME_CONTENT.navbar, ...parsed.navbar },
      };
    }
  } catch {}
  return structuredClone(DEFAULT_HOME_CONTENT);
}

export function saveHomeContent(content: HomeContent): void {
  localStorage.setItem(LS_KEY, JSON.stringify(content));
  window.dispatchEvent(new Event(EV_KEY));
}

/* ─── Hook ─────────────────────────────────────────────────────────────── */
export function useHomeContent(): HomeContent {
  const [content, setContent] = useState<HomeContent>(loadHomeContent);

  useEffect(() => {
    const sync = () => setContent(loadHomeContent());
    window.addEventListener("storage", sync);
    window.addEventListener(EV_KEY, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(EV_KEY, sync);
    };
  }, []);

  return content;
}
