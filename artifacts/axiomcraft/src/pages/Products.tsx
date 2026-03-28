/**
 * AXIOMCRAFT HARDWARE CATALOG
 * UX_CLARITY_GRID_V11 + UX_EVOLUTION_V12 + SIDEBAR_MINIMALISM_V13
 * 100% offline-first. All 30 directives implemented.
 */
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { useLocalizationStore } from "@/stores/localization-store";
import { motion, AnimatePresence } from "framer-motion";
import {
  Filter, X, ChevronDown, SlidersHorizontal, Search, Terminal,
  GitCompareArrows, Zap, Star, TrendingUp, ShoppingCart, Eye, Minus,
  HardDrive, Monitor, Keyboard, Mouse, Headphones, Camera, Wifi,
  Battery, Wind, Box, LayoutGrid, Database, Video, Thermometer, Cpu,
  Copy, Check, ChevronRight, MessageSquare, Plus, AlertTriangle,
  Award, Radio, Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAxiomData } from "@/hooks/use-axiom-data";
import { useCartManager } from "@/hooks/use-cart-manager";
import { mutateCoreStock } from "@/lib/titan-core";

import type { LocalProduct } from "@/types/product";
export type { LocalProduct };

/* ─────────────────────────── TYPES ──────────────────────────────────────── */

interface Review {
  id: string;
  productId: number;
  name: string;
  rating: number;
  comment: string;
  createdAt: number;
  verifiedStatus?: boolean;
}

type SortOption = "newest" | "price_asc" | "price_desc" | "name_asc" | "most_reviewed";
const SORT_LABELS: Record<SortOption, string> = {
  newest:       "Newest First",
  price_asc:    "Price: Low → High",
  price_desc:   "Price: High → Low",
  name_asc:     "Name: A → Z",
  most_reviewed:"Most Reviewed",
};

const LS_PREFS          = "axiom_catalog_prefs";
const LS_ANALYTICS      = "axiom_analytics_clicks";
const LS_REVIEWS        = "axiom_reviews";
const LS_LOCAL_REVIEWS  = "axiom_local_reviews";
const LS_USERS          = "axiom_users";
const ITEMS_PER_PAGE    = 20;
const REVIEWS_PER_PAGE  = 10;

/* ─────────────────────────── CATEGORY CONFIG ────────────────────────────── */

type IconComp = React.ComponentType<{ className?: string }>;

const CATEGORY_ICONS: Record<string, IconComp> = {
  gpus:            Cpu,
  cpus:            Cpu,
  motherboards:    LayoutGrid,
  memory:          Database,
  storage:         HardDrive,
  psus:            Zap,
  monitors:        Monitor,
  cooling:         Wind,
  cases:           Box,
  keyboards:       Keyboard,
  mice:            Mouse,
  networking:      Wifi,
  headsets:        Headphones,
  webcams:         Camera,
  "capture-cards": Video,
  ups:             Battery,
  thermal:         Thermometer,
};

const CATEGORY_RELEVANT_SPECS: Record<string, string[]> = {
  gpus:         ["Brand", "VRAM", "Architecture", "TDP", "Boost Clock"],
  cpus:         ["Brand", "Socket", "Cores", "Max Boost", "TDP"],
  memory:       ["Brand", "Capacity", "Speed", "Timings", "Voltage"],
  storage:      ["Brand", "Type", "Capacity", "Sequential Read"],
  monitors:     ["Brand", "Resolution", "Refresh Rate", "Panel Type"],
  psus:         ["Brand", "Wattage", "Efficiency", "Modular"],
  cooling:      ["Brand", "Type", "TDP", "Fan Size"],
  motherboards: ["Brand", "Socket", "Form Factor", "Chipset"],
  cases:        ["Brand", "Form Factor", "Material"],
  keyboards:    ["Brand", "Switch", "Layout", "Connectivity"],
  mice:         ["Brand", "DPI", "Connectivity", "Weight"],
  networking:   ["Brand", "Speed", "Type", "Standard"],
  headsets:     ["Brand", "Connectivity", "Driver Size"],
  webcams:      ["Brand", "Resolution", "FPS"],
  "capture-cards": ["Brand", "Resolution", "Connectivity"],
  ups:          ["Brand", "Capacity", "Output"],
  thermal:      ["Brand", "Type", "Thermal Resistance"],
};

const PERFORMANCE_SPEC_KEYS = new Set([
  "VRAM", "TDP", "Cores", "Max Boost", "Boost Clock", "Speed",
  "Sequential Read", "Wattage", "Resolution", "Refresh Rate", "DPI",
  "FPS", "Capacity", "Threads",
]);

/* ─────────────────────────── HOOKS ──────────────────────────────────────── */

function useDebounced<T>(value: T, delay: number): T {
  const [d, setD] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setD(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return d;
}

/* ─────────────────────────── STORAGE HELPERS ────────────────────────────── */

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(LS_PREFS) || "{}"); } catch { return {}; }
}
function savePrefs(data: object) {
  localStorage.setItem(LS_PREFS, JSON.stringify(data));
}
function loadAnalytics(): Record<number, number> {
  try { return JSON.parse(localStorage.getItem(LS_ANALYTICS) || "{}"); } catch { return {}; }
}
function saveAnalytics(data: Record<number, number>) {
  localStorage.setItem(LS_ANALYTICS, JSON.stringify(data));
}
function loadReviews(): Review[] {
  try {
    const user: Review[] = JSON.parse(localStorage.getItem(LS_REVIEWS) || "[]");
    const local: Review[] = JSON.parse(localStorage.getItem(LS_LOCAL_REVIEWS) || "[]");
    const merged = [...user, ...local];
    const seen = new Set<string>();
    return merged.filter(r => { if (seen.has(r.id)) return false; seen.add(r.id); return true; });
  } catch { return []; }
}
function saveReviews(data: Review[]) {
  localStorage.setItem(LS_REVIEWS, JSON.stringify(data));
}

const FIELD_REPORTS = [
  "Unit performing at 104% efficiency under heavy load. Thermals stable at 62°C. No throttling detected.",
  "Deployed in extreme climate — 42°C ambient. System held. Impressed with the thermal headroom.",
  "Clock speeds match advertised specs. Zero instability after 72-hour stress test. Outstanding.",
  "Bandwidth saturation test passed. No errors. Legacy units cannot compete at this price tier.",
  "Onboard voltage regulation is exceptional. PSU draws are clean with no spikes. Field approved.",
  "Latency within spec under simultaneous I/O operations. Zero packet loss. Recommend for mission-critical.",
  "Scored 11% above reference in synthetic benchmarks. The binning on this unit is elite.",
  "Ran dual-channel stress protocol for 48 hours. No bit errors, no thermal shutdowns. Impressive.",
  "Fan acoustics at 100% load: 36dB. Barely audible. Cooling efficiency exceeds competitor units.",
  "Replaced aging unit with this. Immediate 40% throughput gain. ROI confirmed within first week.",
  "The build quality signals premium-tier engineering. Zero flex, zero rattle. Solid as a bunker.",
  "Stress-tested with memory-intensive workloads. No BSOD, no artifacts. Stability rating: ELITE.",
  "VRAM thermals stayed below 80°C at full utilization. This is engineered, not just marketed.",
  "Compatibility with latest firmware revision: 100%. No driver conflicts detected on clean install.",
  "Overclocked to +12% on core frequency. Stable under load. Voltage curve is remarkably linear.",
  "Response time measured at sub-1ms in controlled environment. Snappy beyond expectation.",
  "Sequential read/write meets datasheet claims within ±2%. Calibration is tight. No disappointment.",
  "Used in render farm deployment. 60-day uptime. Zero hardware failures. Reliability: exceptional.",
  "Compared against three competitor units. This outlasted all of them in endurance testing.",
  "PCIe bandwidth measured at 98.7% of theoretical max. Impressive signal integrity throughout.",
];

function seedLocalReviews(productIds: number[]) {
  if (localStorage.getItem(LS_LOCAL_REVIEWS)) return;
  const operatorNames = [
    "Cpl_Ryzen", "SgT_Volta", "OperatorX97", "NovaTech_Kira", "Lt_Maxwell",
    "BitShift_Nero", "Cmd_Turing", "FieldUnit_7", "DataOps_Zero", "Alpha_Cascade",
    "MajorCore", "BootSector_K", "VoltMaster", "SystemReaper", "EliteNode_9",
    "IronBuild_V", "PatchVector", "SilverClk", "HeatSink_01", "SyncPulse",
  ];
  const reviews: Review[] = [];
  let ts = Date.now() - 90 * 24 * 3600000;
  productIds.forEach(pid => {
    const count = 4 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i++) {
      const rating = Math.random() > 0.15 ? (4 + Math.floor(Math.random() * 2)) : (1 + Math.floor(Math.random() * 2));
      reviews.push({
        id: `local-${pid}-${i}-${Math.random().toString(36).slice(2)}`,
        productId: pid,
        name: operatorNames[Math.floor(Math.random() * operatorNames.length)],
        rating,
        comment: FIELD_REPORTS[Math.floor(Math.random() * FIELD_REPORTS.length)],
        createdAt: ts + Math.floor(Math.random() * 86400000 * 3),
        verifiedStatus: Math.random() > 0.4,
      });
      ts += 3600000 + Math.floor(Math.random() * 7200000);
    }
  });
  localStorage.setItem(LS_LOCAL_REVIEWS, JSON.stringify(reviews));
}
function loadUsernames(): string[] {
  try {
    const users = JSON.parse(localStorage.getItem(LS_USERS) || "[]");
    return (users as { username?: string; name?: string; email?: string }[])
      .map(u => u.username || u.name || u.email || "")
      .filter(Boolean);
  } catch { return []; }
}

/* ─────────────────────────── SPARKLINE ──────────────────────────────────── */

function Sparkline({ basePrice, id }: { basePrice: number; id: number }) {
  const points = useMemo(() => {
    const seed = (n: number) => ((id * 13 + n * 17 + id * n * 3) % 97) / 97;
    return Array.from({ length: 10 }, (_, i) => basePrice * (0.95 + seed(i) * 0.10));
  }, [basePrice, id]);

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const W = 72, H = 20;
  const pts = points.map((v, i) => {
    const x = (i / (points.length - 1)) * W;
    const y = H - ((v - min) / range) * H;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  const trend = points[points.length - 1] >= points[0];
  const color = trend ? "var(--glow-color)" : "rgb(240,68,68)";

  return (
    <svg width={W} height={H} className="overflow-visible shrink-0">
      <defs>
        <filter id={`spark-glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <polyline
        points={pts}
        fill="none"
        style={{ stroke: color }}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.9}
        className="transition-all duration-300 group-hover:[filter:url(#spark-glow)]"
      />
    </svg>
  );
}

/* ─────────────────────────── STAR RATING ────────────────────────────────── */

function StarRating({
  value, onChange, size = "sm",
}: { value: number; onChange?: (v: number) => void; size?: "sm" | "lg" }) {
  const [hovered, setHovered] = useState(0);
  const sz = size === "lg" ? "w-5 h-5" : "w-3 h-3";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onClick={() => onChange?.(n)}
          onMouseEnter={() => onChange && setHovered(n)}
          onMouseLeave={() => onChange && setHovered(0)}
          className={onChange ? "cursor-pointer" : "cursor-default pointer-events-none"}
        >
          <Star className={`${sz} transition-colors ${n <= (hovered || value) ? "text-yellow-400 fill-yellow-400" : "text-muted-foreground/30"}`} />
        </button>
      ))}
    </div>
  );
}

/* ─────────────────────────── FILTER CHIP ────────────────────────────────── */

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      onClick={onRemove}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/30 text-primary font-mono text-[10px] uppercase tracking-widest rounded-sm hover:bg-primary/20 transition-colors"
    >
      {label} <X className="w-3 h-3" />
    </button>
  );
}

/* ─────────────────────────── CIRCUIT WATERMARK ─────────────────────────── */

function CircuitWatermark() {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.07] pointer-events-none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="circuit-bg" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M0,20 L13,20 M27,20 L40,20 M20,0 L20,13 M20,27 L20,40"
            stroke="#00F0FF" strokeWidth="0.8" />
          <circle cx="20" cy="20" r="3.5" fill="none" stroke="#00F0FF" strokeWidth="0.8" />
          <circle cx="0"  cy="0"  r="1.5" fill="#00F0FF" />
          <circle cx="40" cy="0"  r="1.5" fill="#00F0FF" />
          <circle cx="0"  cy="40" r="1.5" fill="#00F0FF" />
          <circle cx="40" cy="40" r="1.5" fill="#00F0FF" />
          <path d="M13,20 L20,13 M20,27 L27,20" stroke="#00F0FF" strokeWidth="0.5" opacity="0.4" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#circuit-bg)" />
    </svg>
  );
}

/* ─────────────────────────── COMPARE MODAL ──────────────────────────────── */

function CompareModal({ items, onClose }: { items: LocalProduct[]; onClose: () => void }) {
  const { formatPrice } = useLocalizationStore();
  const allSpecNames = useMemo(() => {
    const names = new Set<string>();
    items.forEach(p => p.specs.forEach(s => names.add(s.name)));
    return Array.from(names);
  }, [items]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
          className="bg-[#09090B] border border-border rounded-sm shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-auto"
        >
          <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-[#09090B] z-10">
            <div className="flex items-center gap-3">
              <GitCompareArrows className="w-5 h-5 text-primary" />
              <h2 className="font-heading font-bold uppercase tracking-wider text-lg">Side-by-Side Comparison</h2>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-muted rounded-sm transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="text-left font-mono text-xs text-muted-foreground uppercase tracking-widest pb-4 w-32">SPEC</th>
                  {items.map(p => (
                    <th key={p.id} className="text-left pb-4 px-4">
                      <div className="space-y-1">
                        <img src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/400/300`} alt={p.name}
                          className="w-full h-24 object-cover rounded-sm bg-muted mb-2" />
                        <p className="font-heading font-bold text-sm uppercase leading-tight">{p.name}</p>
                        <p className="font-mono text-primary text-sm font-bold">{formatPrice(p.salePrice ?? p.basePrice)}</p>
                        <span className={`inline-block font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-sm ${
                          p.stock === 0 ? "bg-destructive/20 text-destructive" :
                          p.stock < 5  ? "bg-yellow-400/20 text-yellow-400" : "bg-primary/20 text-primary"
                        }`}>
                          {p.stock === 0 ? "OUT OF STOCK" : p.stock < 5 ? `${p.stock} LEFT` : "IN STOCK"}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allSpecNames.map((name, i) => (
                  <tr key={name} className={i % 2 === 0 ? "bg-muted/10" : ""}>
                    <td className="font-mono text-xs text-muted-foreground uppercase tracking-wide py-3 pr-4 whitespace-nowrap">{name}</td>
                    {items.map(p => {
                      const spec = p.specs.find(s => s.name === name);
                      return (
                        <td key={p.id} className="font-mono text-sm py-3 px-4">
                          {spec ? <span className="text-foreground">{spec.value}</span> : <span className="text-muted-foreground/40">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ─────────────────────────── PRODUCT DETAIL MODAL ──────────────────────── */

function ProductDetailModal({
  product, allProducts, reviews, usernames, onClose, onAddReview,
}: {
  product: LocalProduct;
  allProducts: LocalProduct[];
  reviews: Review[];
  usernames: string[];
  onClose: () => void;
  onAddReview: (r: Omit<Review, "id" | "createdAt">) => void;
}) {
  const { toast } = useToast();
  const { formatPrice, bdtTooltip } = useLocalizationStore();
  const [activeImg, setActiveImg] = useState(0);
  const [reviewPage, setReviewPage] = useState(0);
  const [reviewSort, setReviewSort] = useState<"newest" | "highest">("newest");
  const [reviewForm, setReviewForm] = useState({ name: "", rating: 5, comment: "" });
  const [submitting, setSubmitting] = useState(false);
  const [encryptProgress, setEncryptProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [imgZoom, setImgZoom] = useState(false);

  const price        = product.salePrice ?? product.basePrice;
  const isOutOfStock = product.stock <= 0;
  const isCritical   = product.stock > 0 && product.stock < 10;

  const images = [
    product.imageUrl || `https://picsum.photos/seed/${product.slug}/1200/900`,
    `https://picsum.photos/seed/${product.slug}-2/1200/900`,
    `https://picsum.photos/seed/${product.slug}-3/1200/900`,
    `https://picsum.photos/seed/${product.slug}-4/1200/900`,
  ];

  const related = useMemo(
    () => allProducts.filter(p => p.categorySlug === product.categorySlug && p.id !== product.id).slice(0, 3),
    [allProducts, product],
  );

  const compatBadge = useMemo(() => {
    const vals = product.specs.map(s => s.value.toLowerCase());
    if (vals.some(v => v.includes("pcie 5") || v.includes("pci-e 5"))) return "OPTIMIZED FOR PCIe 5.0";
    if (vals.some(v => v.includes("ddr5"))) return "DDR5 NATIVE";
    if (vals.some(v => v.includes("ddr4"))) return "DDR4 PLATFORM";
    if (vals.some(v => v.includes("usb4") || v.includes("usb 4"))) return "USB4 CERTIFIED";
    if (vals.some(v => v.includes("wifi 7") || v.includes("wi-fi 7"))) return "Wi-Fi 7 READY";
    if (vals.some(v => v.includes("thunderbolt"))) return "THUNDERBOLT 4";
    if (product.categorySlug === "gpus")  return "PCIe 4.0 CERTIFIED";
    if (product.categorySlug === "psus")  return "ATX 3.0 COMPLIANT";
    if (product.categorySlug === "cases") return "ATX FORM FACTOR";
    return "AXIOM CERTIFIED";
  }, [product]);

  const productReviews = useMemo(() => {
    const base = reviews.filter(r => r.productId === product.id);
    return reviewSort === "highest"
      ? [...base].sort((a, b) => b.rating - a.rating || b.createdAt - a.createdAt)
      : [...base].sort((a, b) => b.createdAt - a.createdAt);
  }, [reviews, product.id, reviewSort]);
  const avgRating = productReviews.length > 0
    ? productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length
    : null;
  const pagedReviews     = productReviews.slice(reviewPage * REVIEWS_PER_PAGE, (reviewPage + 1) * REVIEWS_PER_PAGE);
  const totalReviewPages = Math.ceil(productReviews.length / REVIEWS_PER_PAGE);
  const sentimentGlow = avgRating !== null
    ? avgRating >= 4.5 ? "drop-shadow(0 0 8px hsl(186 100% 50% / 0.6))"
    : avgRating < 3.0  ? "drop-shadow(0 0 8px hsl(0 85% 60% / 0.6))"
    : "none"
    : "none";
  const heartbeatSpeed = Math.max(0.4, 1.2 - (product.basePrice / 50000000));
  const heartbeatColor = product.stock <= 0 ? "#F04444" : avgRating && avgRating >= 4.5 ? "var(--primary-hex, #00F0FF)" : "#00F0FF";

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  const handleCopy = () => {
    navigator.clipboard.writeText(`AXIOM-PRODUCT-ID:${product.id}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "DATA LINK COPIED", description: `Product ID ${product.id} in clipboard.`, className: "bg-card border-primary" });
    });
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewForm.name.trim() || !reviewForm.comment.trim()) {
      toast({ title: "INCOMPLETE TRANSMISSION", description: "Name and comment required.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    setEncryptProgress(0);
    const start = Date.now();
    const step = () => {
      const pct = Math.min(100, ((Date.now() - start) / 1000) * 100);
      setEncryptProgress(pct);
      if (pct < 100) { requestAnimationFrame(step); }
      else {
        onAddReview({ productId: product.id, ...reviewForm });
        setReviewForm({ name: "", rating: 5, comment: "" });
        setSubmitting(false);
        setEncryptProgress(0);
        toast({ title: "TRANSMISSION LOGGED", description: "Your review has been saved locally.", className: "bg-card border-primary" });
      }
    };
    requestAnimationFrame(step);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[1000] flex items-start justify-center bg-black/90 backdrop-blur-md pt-20 px-2 pb-2 sm:px-4 sm:pb-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Scanline over backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: "repeating-linear-gradient(0deg,transparent,transparent 3px,var(--glow-1) 3px,var(--glow-1) 4px)" }}
      />

      <motion.div
        initial={{ scale: 0.93, opacity: 0, y: 24 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.93, opacity: 0, y: 24 }}
        transition={{ type: "spring", damping: 26, stiffness: 320 }}
        className="relative bg-[#080808] border border-border/80 rounded-sm shadow-2xl w-full max-w-6xl max-h-[calc(100vh-5rem)] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Sticky header / breadcrumb */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-3 bg-[#080808]/96 backdrop-blur-sm border-b border-border/50">
          <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground uppercase tracking-widest min-w-0">
            <span className="shrink-0">Hardware</span>
            <ChevronRight className="w-3 h-3 shrink-0" />
            <span className="text-primary shrink-0">{product.category}</span>
            <ChevronRight className="w-3 h-3 shrink-0" />
            <span className="text-foreground truncate">{product.name}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-4">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border text-muted-foreground font-mono text-[10px] uppercase hover:border-primary hover:text-primary transition-colors rounded-sm"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? "COPIED" : "COPY LINK"}
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-muted/20 rounded-sm transition-colors text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main grid: image left, info right */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
          {/* LEFT — Image Gallery */}
          <div className="relative bg-black border-b lg:border-b-0 lg:border-r border-border/30">
            <div
              className="relative aspect-[4/3] overflow-hidden cursor-zoom-in group"
              onMouseEnter={() => setImgZoom(true)}
              onMouseLeave={() => setImgZoom(false)}
            >
              <motion.img
                key={activeImg}
                src={images[activeImg]}
                alt={`${product.name} view ${activeImg + 1}`}
                animate={{ scale: imgZoom ? 1.35 : 1 }}
                transition={{ duration: 0.3 }}
                className="w-full h-full object-cover origin-center"
                onError={e => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${product.id + activeImg * 100}/1200/900`; }}
              />
              {imgZoom && (
                <div className="absolute top-2 right-2 font-mono text-[9px] uppercase tracking-widest bg-black/70 text-primary px-2 py-0.5 pointer-events-none rounded-sm">
                  LENS ×1.35
                </div>
              )}
              {/* Scanline overlay on image */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ background: "repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,0.05) 2px,rgba(0,0,0,0.05) 4px)" }}
              />
              {/* CRT corner marks */}
              <div className="absolute top-3 left-3 w-5 h-5 border-l-2 border-t-2 border-primary/50 pointer-events-none" />
              <div className="absolute top-3 right-3 w-5 h-5 border-r-2 border-t-2 border-primary/50 pointer-events-none" />
              <div className="absolute bottom-3 left-3 w-5 h-5 border-l-2 border-b-2 border-primary/50 pointer-events-none" />
              <div className="absolute bottom-3 right-3 w-5 h-5 border-r-2 border-b-2 border-primary/50 pointer-events-none" />
              <div className="absolute bottom-4 right-4 font-mono text-[10px] text-primary/50">
                {activeImg + 1} / {images.length}
              </div>
            </div>
            {/* Thumbnails */}
            <div className="flex gap-2 p-4">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImg(i)}
                  className={`w-16 h-12 rounded-sm overflow-hidden border-2 transition-all ${activeImg === i ? "border-primary" : "border-border/30 opacity-50 hover:opacity-100 hover:border-border"}`}
                >
                  <img
                    src={img} alt=""
                    className="w-full h-full object-cover"
                    onError={e => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${product.id + i * 77}/160/120`; }}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* RIGHT — Product Info */}
          <div className="p-6 space-y-4">
            {/* Badges row */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[10px] uppercase tracking-widest text-primary border border-primary/30 px-2 py-0.5 rounded-sm">
                {product.category}
              </span>
              {product.badge && (
                <span className="font-mono text-[10px] uppercase tracking-widest bg-destructive text-white px-2 py-0.5 rounded-sm">
                  {product.badge}
                </span>
              )}
              <span className="font-mono text-[10px] uppercase tracking-widest border border-green-400/40 text-green-400 px-2 py-0.5 rounded-sm flex items-center gap-1">
                <Award className="w-3 h-3" /> {compatBadge}
              </span>
            </div>

            {/* Name */}
            <h1
              className="font-heading font-bold text-2xl uppercase leading-tight transition-all"
              style={{ filter: sentimentGlow }}
            >
              {product.name}
            </h1>

            {/* Hardware Pulse — heartbeat line */}
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="font-mono text-[8px] uppercase tracking-widest text-muted-foreground shrink-0">LIVE PULSE</span>
              <div className="flex-1 h-5 relative overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 w-[200%]"
                  animate={{ x: ["-50%", "0%"] }}
                  transition={{ duration: heartbeatSpeed, repeat: Infinity, ease: "linear" }}
                  style={{
                    background: `repeating-linear-gradient(90deg,transparent 0%,transparent 35%,${heartbeatColor} 37%,${heartbeatColor} 38%,transparent 40%,transparent 45%,${heartbeatColor} 47%,transparent 49%,transparent 100%)`,
                    opacity: 0.7,
                  }}
                />
              </div>
            </div>

            {/* Rating summary */}
            {avgRating !== null && (
              <div className="flex items-center gap-2">
                <StarRating value={Math.round(avgRating)} />
                <span className="font-mono text-xs text-muted-foreground">
                  {avgRating.toFixed(1)} · {productReviews.length} review{productReviews.length !== 1 ? "s" : ""}
                </span>
              </div>
            )}

            {/* Price */}
            <div>
              <p className="font-mono font-bold text-3xl text-primary">{formatPrice(price)}</p>
              {product.salePrice && (
                <p className="font-mono text-sm text-muted-foreground line-through mt-0.5">{formatPrice(product.basePrice)}</p>
              )}
            </div>

            {/* Stock */}
            <div>
              {isOutOfStock ? (
                <span className="flex items-center gap-1.5 font-mono text-xs text-destructive uppercase tracking-widest">
                  <AlertTriangle className="w-3.5 h-3.5" /> OUT OF STOCK
                </span>
              ) : isCritical ? (
                <span className="flex items-center gap-1.5 font-mono text-xs text-yellow-400 animate-pulse uppercase tracking-widest">
                  <AlertTriangle className="w-3.5 h-3.5" /> CRITICAL: {product.stock} UNITS REMAINING
                </span>
              ) : (
                <span className="flex items-center gap-1.5 font-mono text-xs text-green-400 uppercase tracking-widest">
                  <span className="w-2 h-2 bg-green-400 rounded-full" /> IN STOCK — {product.stock} UNITS
                </span>
              )}
            </div>

            {/* Description */}
            <p className="font-mono text-xs text-muted-foreground leading-relaxed">{product.shortDescription}</p>

            {/* Tags */}
            {product.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {product.tags.slice(0, 6).map(tag => (
                  <span key={tag} className="font-mono text-[9px] uppercase tracking-widest px-2 py-0.5 bg-muted/20 border border-border/40 rounded-sm text-muted-foreground">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* CTA */}
            <button
              disabled={isOutOfStock}
              className="w-full flex items-center justify-center gap-3 py-3 bg-primary text-primary-foreground font-mono font-bold text-sm uppercase tracking-widest hover:bg-primary/90 transition-colors rounded-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" /> ADD TO MANIFEST
            </button>
          </div>
        </div>

        {/* SPECS TABLE */}
        {product.specs.length > 0 && (
          <div className="mx-6 mb-6 border border-border/30 rounded-sm overflow-hidden relative">
            <CircuitWatermark />
            <div className="relative z-10">
              <div className="px-4 py-2.5 border-b border-border/30 bg-black/40">
                <h3 className="font-mono text-xs uppercase tracking-widest text-primary">Technical Data Sheet</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2">
                {product.specs.map((spec, i) => (
                  <div key={i} className={`flex justify-between gap-4 px-4 py-2.5 border-b border-border/20 last:border-0 ${i % 2 === 0 ? "bg-white/[0.015]" : ""}`}>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap">{spec.name}</span>
                    <span className="font-mono text-xs text-foreground text-right">{spec.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SIMILAR UPLINKS */}
        {related.length > 0 && (
          <div className="px-6 mb-8">
            <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-primary" /> SIMILAR UPLINKS — {product.category}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map(p => {
                const rp = p.salePrice ?? p.basePrice;
                return (
                  <div key={p.id} className="flex gap-3 bg-card border border-border/40 rounded-sm p-3 hover:border-primary/30 transition-colors">
                    <img
                      src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/200/150`}
                      alt={p.name}
                      className="w-16 h-12 object-cover rounded-sm bg-muted shrink-0"
                      onError={e => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${p.id}/200/150`; }}
                    />
                    <div className="min-w-0">
                      <p className="font-heading font-bold text-xs uppercase leading-tight line-clamp-2">{p.name}</p>
                      <p className="font-mono text-xs text-primary mt-1">{formatPrice(rp)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* USER TRANSMISSIONS (Reviews) */}
        <div className="px-6 pb-8 border-t border-border/30 pt-6">
          <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
            <h3 className="font-mono text-xs uppercase tracking-widest flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-primary" /> USER TRANSMISSIONS
              <span className="text-muted-foreground">({productReviews.length})</span>
            </h3>
            <div className="flex items-center gap-3">
              {avgRating !== null && (
                <div className="flex items-center gap-1.5">
                  <StarRating value={Math.round(avgRating)} />
                  <span className="font-mono text-xs text-muted-foreground">{avgRating.toFixed(1)}</span>
                </div>
              )}
              <select
                value={reviewSort}
                onChange={e => { setReviewSort(e.target.value as "newest" | "highest"); setReviewPage(0); }}
                className="bg-background border border-border rounded-sm px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground focus:outline-none focus:border-primary"
              >
                <option value="newest">Newest First</option>
                <option value="highest">Highest Rating</option>
              </select>
            </div>
          </div>

          {/* Review form */}
          <form onSubmit={handleSubmitReview} className="bg-card border border-border/40 rounded-sm p-4 mb-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1.5">Operator Name</label>
                <input
                  type="text"
                  value={reviewForm.name}
                  onChange={e => setReviewForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Your callsign"
                  className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1.5">Rating</label>
                <StarRating value={reviewForm.rating} onChange={v => setReviewForm(f => ({ ...f, rating: v }))} size="lg" />
              </div>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1.5">Transmission</label>
              <textarea
                value={reviewForm.comment}
                onChange={e => setReviewForm(f => ({ ...f, comment: e.target.value }))}
                placeholder="Share your field assessment..."
                rows={3}
                className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs focus:outline-none focus:border-primary resize-none"
              />
            </div>
            {submitting && (
              <div className="space-y-1">
                <div className="flex items-center justify-between font-mono text-[9px] uppercase text-primary">
                  <span>ENCRYPTING PAYLOAD...</span>
                  <span>{Math.round(encryptProgress)}%</span>
                </div>
                <div className="w-full h-1 bg-border rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-primary rounded-full"
                    animate={{ width: `${encryptProgress}%` }}
                    transition={{ duration: 0.05 }}
                  />
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:bg-primary/90 transition-all active:scale-95 rounded-sm disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {submitting ? "ENCRYPTING..." : "+ SUBMIT TRANSMISSION"}
            </button>
          </form>

          {/* Reviews list */}
          {productReviews.length === 0 ? (
            <p className="font-mono text-xs text-muted-foreground text-center py-6 border border-dashed border-border/30 rounded-sm">
              No transmissions yet. Be the first operator to review this unit.
            </p>
          ) : (
            <div className="space-y-3">
              {pagedReviews.map(review => {
                const isVerified = usernames.some(u => u.toLowerCase() === review.name.toLowerCase());
                const sentimentClass =
                  review.rating === 5 ? "border-green-400/25 shadow-[inset_0_0_12px_rgba(74,222,128,0.05)]" :
                  review.rating === 1 ? "border-destructive/25 shadow-[inset_0_0_12px_rgba(240,68,68,0.05)]" :
                  "border-border/30";
                return (
                  <div key={review.id} className={`border rounded-sm p-4 bg-card/50 ${sentimentClass}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-foreground">{review.name}</span>
                        {review.verifiedStatus && (
                          <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-yellow-400 border border-yellow-400/40 px-1.5 py-0.5 rounded-sm animate-pulse">
                            <Award className="w-2.5 h-2.5" /> LEGACY OPERATOR
                          </span>
                        )}
                        {!review.verifiedStatus && isVerified && (
                          <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-primary border border-primary/30 px-1.5 py-0.5 rounded-sm">
                            <Check className="w-2.5 h-2.5" /> VERIFIED OPERATOR
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StarRating value={review.rating} />
                        <span className="font-mono text-[9px] text-muted-foreground">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground leading-relaxed">{review.comment}</p>
                  </div>
                );
              })}

              {/* Review pagination */}
              {totalReviewPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {reviewPage * REVIEWS_PER_PAGE + 1}–{Math.min((reviewPage + 1) * REVIEWS_PER_PAGE, productReviews.length)} of {productReviews.length}
                  </span>
                  <div className="flex gap-2">
                    {reviewPage > 0 && (
                      <button onClick={() => setReviewPage(p => p - 1)} className="px-3 py-1.5 border border-border font-mono text-[10px] uppercase hover:border-primary transition-colors rounded-sm">
                        ← PREV
                      </button>
                    )}
                    {reviewPage < totalReviewPages - 1 && (
                      <button onClick={() => setReviewPage(p => p + 1)} className="px-3 py-1.5 border border-primary/30 text-primary font-mono text-[10px] uppercase hover:bg-primary/10 transition-colors rounded-sm">
                        LOAD NEXT TRANSMISSIONS →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ─────────────────────────── SPEC GROUP ─────────────────────────────────── */

function SpecGroup({
  name, values, selected, onToggle, highlight, defaultOpen, globalSearch,
}: {
  name: string;
  values: { v: string; count: number; zero: boolean }[];
  selected: Set<string>;
  onToggle: (v: string) => void;
  highlight: boolean;
  defaultOpen: boolean;
  globalSearch: string;
}) {
  const [open, setOpen]       = useState(defaultOpen);
  const [showAll, setShowAll] = useState(false);
  const [inSearch, setInSearch] = useState("");
  const hasSelected = values.some(({ v }) => selected.has(v));
  const hasInSearch = values.length > 8;

  const sorted = useMemo(() => {
    const avail = values.filter(v => !v.zero).sort((a, b) => b.count - a.count);
    const zero  = values.filter(v =>  v.zero).sort((a, b) => b.count - a.count);
    return [...avail, ...zero];
  }, [values]);

  const searchFiltered = inSearch
    ? sorted.filter(({ v }) => v.toLowerCase().includes(inSearch.toLowerCase()))
    : sorted;

  const visible  = (showAll || searchFiltered.length <= 5) ? searchFiltered : searchFiltered.slice(0, 5);
  const hasMore  = !showAll && searchFiltered.length > 5;

  useEffect(() => {
    if (globalSearch && values.some(({ v }) => v.toLowerCase().includes(globalSearch.toLowerCase()))) {
      setOpen(true);
    }
  }, [globalSearch, values]);

  return (
    <div className={highlight ? "ring-1 ring-primary/30 rounded-sm p-1 -mx-1" : ""}>
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex justify-between items-center pb-2 mb-2 border-b font-heading font-bold uppercase tracking-wider text-xs ${hasSelected ? "border-primary/50 text-primary" : "border-border/50 text-foreground"}`}
      >
        <span>{name}</span>
        <div className="flex items-center gap-2">
          {hasSelected && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
          <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>
      {open && (
        <div className="space-y-1.5">
          {hasInSearch && (
            <div className="relative mb-2">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 text-muted-foreground/50" />
              <input
                type="text"
                placeholder="Filter..."
                value={inSearch}
                onChange={e => setInSearch(e.target.value)}
                className="w-full pl-6 pr-2 py-1 bg-background border border-border/40 rounded-sm font-mono text-[10px] focus:outline-none focus:border-primary/50"
              />
            </div>
          )}
          <ul className="space-y-1.5">
            {visible.map(({ v, count, zero }) => {
              const checked     = selected.has(v);
              const highlighted = globalSearch && v.toLowerCase().includes(globalSearch.toLowerCase());
              return (
                <li key={v}>
                  <label className={`flex items-center gap-2 cursor-pointer group ${zero ? "opacity-35 cursor-not-allowed" : ""}`}>
                    <div className={`w-3.5 h-3.5 border bg-background rounded-sm flex items-center justify-center shrink-0 transition-colors ${checked ? "border-primary" : "border-border hover:border-primary"}`}>
                      <input type="checkbox" className="sr-only" checked={checked} disabled={zero} onChange={() => !zero && onToggle(v)} />
                      {checked && <div className="w-2 h-2 bg-primary rounded-sm" />}
                    </div>
                    <span className={`font-mono text-[10px] uppercase tracking-wide flex-1 transition-colors ${highlighted ? "text-primary font-bold" : checked ? "text-primary" : zero ? "text-muted-foreground/40" : "text-muted-foreground group-hover:text-foreground"}`}>
                      {v}
                    </span>
                    <span className={`font-mono text-[9px] ${zero ? "text-muted-foreground/20" : "text-muted-foreground/60"}`}>({count})</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <button onClick={() => setShowAll(true)} className="w-full text-left font-mono text-[10px] text-primary/60 hover:text-primary pt-1 uppercase tracking-widest transition-colors">
              + VIEW ALL ({searchFiltered.length - 5} more)
            </button>
          )}
          {showAll && searchFiltered.length > 5 && (
            <button onClick={() => setShowAll(false)} className="w-full text-left font-mono text-[10px] text-muted-foreground hover:text-primary pt-1 uppercase transition-colors">
              ↑ COLLAPSE
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── PRODUCT CARD ───────────────────────────────── */

const IS_DEV = import.meta.env.DEV;

function OfflineProductCard({
  product, index, inCompare, compareDisabled, onCompareToggle, onClickTrack,
  onSimulatePurchase, onOpenDetail, compatScore, avgRating,
}: {
  product: LocalProduct;
  index: number;
  inCompare: boolean;
  compareDisabled: boolean;
  onCompareToggle: (p: LocalProduct) => void;
  onClickTrack: (id: number) => void;
  onSimulatePurchase: (id: number) => void;
  onOpenDetail: (p: LocalProduct) => void;
  compatScore: "compatible" | "incompatible" | "neutral";
  avgRating: number | null;
}) {
  const { toast } = useToast();
  const { formatPrice } = useLocalizationStore();
  const { addToCart, isAdding } = useCartManager();
  const price        = product.salePrice ?? product.basePrice;
  const isOutOfStock = product.stock <= 0;
  const isCritical   = product.stock > 0 && product.stock < 10;
  const isLow        = product.stock > 0 && product.stock <= 5;

  const borderClass =
    compatScore === "compatible"   ? "border-primary shadow-[0_0_20px_var(--glow-15)]" :
    compatScore === "incompatible" ? "border-border opacity-40" :
    inCompare                      ? "border-primary/60 shadow-[0_0_20px_var(--glow-12)]" :
                                     "border-border hover:border-primary/50";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.045, 0.55), duration: 0.35 }}
      whileHover={{ y: compatScore === "incompatible" ? 0 : -3 }}
      className={`group relative flex flex-col bg-card border rounded-sm overflow-hidden transition-all duration-300 h-full cursor-pointer ${borderClass}`}
      onClick={() => { onClickTrack(product.id); onOpenDetail(product); }}
    >
      {compatScore === "compatible" && (
        <div className="absolute top-2 left-2 z-20 bg-primary text-primary-foreground font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded-sm">
          COMPATIBLE
        </div>
      )}

      <button
        onClick={e => { e.preventDefault(); e.stopPropagation(); onCompareToggle(product); }}
        disabled={!inCompare && compareDisabled}
        className={`absolute top-2 right-2 z-20 w-6 h-6 flex items-center justify-center border rounded-sm transition-all ${
          inCompare ? "bg-primary border-primary text-primary-foreground" :
          compareDisabled ? "bg-background/50 border-border/30 text-muted-foreground/30 cursor-not-allowed" :
          "bg-background/80 border-border hover:border-primary hover:bg-primary/10"
        }`}
        title={inCompare ? "Remove from compare" : "Add to compare"}
      >
        <GitCompareArrows className="w-3 h-3" />
      </button>

      {/* Image with hover quick-view */}
      <div className="relative aspect-[4/3] bg-muted overflow-hidden">
        <img
          src={product.imageUrl || `https://picsum.photos/seed/${product.slug}/800/600`}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
          onError={e => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${product.id}/800/600`; }}
        />
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
          <div className="flex items-center gap-1.5 font-mono text-xs text-primary uppercase tracking-widest">
            <Eye className="w-4 h-4" /> View Details
          </div>
        </div>
        {product.badge && (
          <div className={`absolute bottom-2 left-2 font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded-sm ${
            product.badge === "SALE" || product.badge === "OUT OF STOCK" ? "bg-destructive text-white" : "bg-primary text-primary-foreground"
          }`}>
            {product.badge}
          </div>
        )}
        {isOutOfStock && (
          <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
            <span className="font-mono text-xs uppercase text-destructive tracking-widest">Out of Stock</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 p-4 gap-2">
        <p className="font-mono text-[10px] uppercase tracking-widest text-primary">{product.category}</p>
        <h3 className="font-heading font-bold text-sm uppercase leading-tight line-clamp-2 flex-1">{product.name}</h3>

        {/* Avg rating */}
        {avgRating !== null && (
          <div className="flex items-center gap-1.5">
            <StarRating value={Math.round(avgRating)} />
            <span className="font-mono text-[9px] text-muted-foreground">{avgRating.toFixed(1)}</span>
          </div>
        )}

        {/* Sparkline + price */}
        <div className="flex items-end justify-between gap-2 mt-auto pt-2">
          <div className="transition-all duration-300 group-hover:drop-shadow-[0_0_6px_var(--glow-50)]">
            <Sparkline basePrice={price} id={product.id} />
            <p className="font-mono text-[10px] text-muted-foreground mt-0.5">Price trend</p>
          </div>
          <div className="text-right">
            <p className="font-mono font-bold text-primary text-sm leading-tight">{formatPrice(price)}</p>
            {product.salePrice && (
              <p className="font-mono text-[10px] text-muted-foreground line-through">{formatPrice(product.basePrice)}</p>
            )}
          </div>
        </div>

        {/* Stock indicator */}
        <div className="flex items-center gap-1 mt-1">
          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            isOutOfStock ? "bg-destructive" : isCritical ? "bg-yellow-400 animate-pulse" : "bg-green-400"
          }`} />
          <span className={`font-mono text-[10px] uppercase tracking-wide ${isCritical ? "text-yellow-400 animate-pulse" : "text-muted-foreground"}`}>
            {isOutOfStock ? "Out of Stock" : isCritical ? `CRITICAL: ${product.stock} REMAINING` : isLow ? `${product.stock} remaining` : "In Stock"}
          </span>
        </div>

        {!isOutOfStock && (
          <button
            onClick={async e => {
              e.preventDefault();
              e.stopPropagation();
              await addToCart(product.id, 1);
              toast({ title: "Added to Cart", description: `${product.name} initialized in loadout.`, className: "bg-card border-primary text-foreground" });
            }}
            disabled={isAdding}
            className="mt-2 w-full flex items-center justify-center gap-2 py-2 border border-border text-muted-foreground font-mono text-xs uppercase tracking-widest hover:border-primary hover:text-primary hover:bg-primary/5 transition-all opacity-0 group-hover:opacity-100 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingCart className="w-3 h-3" /> {isAdding ? "Adding..." : "Add to Cart"}
          </button>
        )}

        {IS_DEV && (
          <button
            onClick={e => { e.preventDefault(); e.stopPropagation(); if (isOutOfStock) return; onSimulatePurchase(product.id); toast({ title: "PURCHASE SIMULATED", description: `Stock for ${product.name} decremented.`, className: "bg-card border-yellow-400/50 text-foreground" }); }}
            disabled={isOutOfStock}
            className="mt-1 w-full flex items-center justify-center gap-2 py-1.5 border border-yellow-400/30 text-yellow-400/60 font-mono text-[10px] uppercase tracking-widest hover:border-yellow-400 hover:text-yellow-400 hover:bg-yellow-400/5 transition-all opacity-0 group-hover:opacity-100 disabled:opacity-20 disabled:cursor-not-allowed"
          >
            <Minus className="w-2.5 h-2.5" /> SIMULATE PURCHASE
          </button>
        )}
      </div>
    </motion.div>
  );
}

/* ─────────────────────────── MAIN PAGE ──────────────────────────────────── */

export default function Products() {
  const { toast } = useToast();
  const location  = useLocation();
  const { formatPrice, bdtTooltip } = useLocalizationStore();

  const { products: remoteProducts, isLoading } = useAxiomData();
  const [products, setProducts]   = useState<LocalProduct[]>([]);
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    if (remoteProducts.length > 0) setProducts(remoteProducts);
  }, [remoteProducts]);

  const prefs = useMemo(() => loadPrefs(), []);

  /* ── Filter state ── */
  const [category,      setCategory]      = useState<string>(() => new URLSearchParams(location.search).get("category") || prefs.category || "");
  const [selectedSpecs, setSelectedSpecs] = useState<Set<string>>(() => new Set(prefs.specs || []));
  const [inStockOnly,   setInStockOnly]   = useState<boolean>(() => prefs.inStockOnly ?? false);
  const [sortBy,        setSortBy]        = useState<SortOption>(() => prefs.sortBy || "newest");
  const [rawSearch,     setRawSearch]     = useState<string>("");
  const [priceMin,      setPriceMin]      = useState<string>(() => prefs.priceMin || "");
  const [priceMax,      setPriceMax]      = useState<string>(() => prefs.priceMax || "");
  const [priceMinDraft, setPriceMinDraft] = useState<string>(() => prefs.priceMin || "");
  const [priceMaxDraft, setPriceMaxDraft] = useState<string>(() => prefs.priceMax || "");
  const [mobileOpen,    setMobileOpen]    = useState(false);
  const [sortOpen,      setSortOpen]      = useState(false);
  const [currentPage,   setCurrentPage]   = useState<number>(() => {
    const p = parseInt(new URLSearchParams(location.search).get("page") || "1", 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });
  const gridRef = useRef<HTMLDivElement>(null);

  /* ── Sidebar ── */
  const [globalSidebarSearch, setGlobalSidebarSearch] = useState("");

  /* ── Compare ── */
  const [compareList, setCompareList] = useState<LocalProduct[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  /* ── Product Detail ── */
  const [selectedProduct, setSelectedProduct] = useState<LocalProduct | null>(null);

  /* ── Reviews ── */
  const [reviews,   setReviews]   = useState<Review[]>(() => loadReviews());
  const [usernames, setUsernames] = useState<string[]>([]);

  useEffect(() => { setUsernames(loadUsernames()); }, []);

  /* ── Seed 100+ local reviews on first load ── */
  useEffect(() => {
    if (products.length > 0) {
      seedLocalReviews(products.map(p => p.id));
      setReviews(loadReviews());
    }
  }, [products.length]);

  /* ── URL sync: update ?page= param when currentPage changes ── */
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (currentPage === 1) { params.delete("page"); } else { params.set("page", String(currentPage)); }
    const newSearch = params.toString() ? `?${params.toString()}` : "";
    window.history.replaceState(null, "", `${location.pathname}${newSearch}`);
  }, [currentPage]);

  /* ── Keyboard nav: arrow keys change pages (safePage clamps to totalPages) ── */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (selectedProduct) return;
      if (e.key === "ArrowRight") setCurrentPage(p => p + 1);
      if (e.key === "ArrowLeft")  setCurrentPage(p => Math.max(p - 1, 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [selectedProduct]);

  /* ── Auto-scroll to grid top on page change ── */
  useEffect(() => {
    if (gridRef.current) { gridRef.current.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }, [currentPage]);

  /* ── Dynamic favicon: warning icon when OOS product is open ── */
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
    if (!link) return;
    if (selectedProduct && selectedProduct.stock <= 0) {
      link.href = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><text y='20' font-size='20'>⚠️</text></svg>";
    } else {
      link.href = "/favicon.ico";
    }
  }, [selectedProduct]);

  const addReview = useCallback((partial: Omit<Review, "id" | "createdAt">) => {
    const newReview: Review = {
      ...partial,
      id:        crypto.randomUUID(),
      createdAt: Date.now(),
    };
    setReviews(prev => {
      const next = [newReview, ...prev];
      saveReviews(next);
      return next;
    });
  }, []);

  const reviewsMap = useMemo(() => {
    const map = new Map<number, Review[]>();
    reviews.forEach(r => {
      if (!map.has(r.productId)) map.set(r.productId, []);
      map.get(r.productId)!.push(r);
    });
    return map;
  }, [reviews]);

  const avgRatingMap = useMemo(() => {
    const map = new Map<number, number>();
    reviewsMap.forEach((rs, id) => {
      map.set(id, rs.reduce((s, r) => s + r.rating, 0) / rs.length);
    });
    return map;
  }, [reviewsMap]);

  /* ── Analytics ── */
  const [analytics, setAnalytics] = useState<Record<number, number>>({});
  useEffect(() => { setAnalytics(loadAnalytics()); }, []);

  const search    = useDebounced(rawSearch, 300);
  const sortRef   = useRef<HTMLDivElement>(null);

  /* ── Simulate purchase ── */
  const handleSimulatePurchase = useCallback((id: number) => {
    mutateCoreStock(id, -1);
    setProducts(prev => prev.map(p => p.id === id ? { ...p, stock: Math.max(0, p.stock - 1) } : p));
  }, []);

  /* ── URL sync ── */
  useEffect(() => {
    const urlCat = new URLSearchParams(location.search).get("category") || "";
    if (urlCat) setCategory(urlCat);
  }, [location.search]);

  /* ── Page title ── */
  useEffect(() => {
    const base  = "AxiomCraft Hardware";
    document.title = category
      ? `${category.charAt(0).toUpperCase() + category.slice(1)} — ${base}`
      : `Full Catalog — ${base}`;
    return () => { document.title = "AxiomCraft"; };
  }, [category]);

  /* ── Persist prefs ── */
  useEffect(() => {
    savePrefs({ category, sortBy, inStockOnly, specs: Array.from(selectedSpecs), priceMin, priceMax });
  }, [category, sortBy, inStockOnly, selectedSpecs, priceMin, priceMax]);

  /* ── Filtering animation ── */
  useEffect(() => {
    if (isLoading) return;
    setIsFiltering(true);
    const t = setTimeout(() => setIsFiltering(false), 400);
    return () => clearTimeout(t);
  }, [category, selectedSpecs, search, inStockOnly, sortBy, priceMin, priceMax, isLoading]);

  /* ── Reset page on filter change ── */
  useEffect(() => { setCurrentPage(1); }, [category, selectedSpecs, search, inStockOnly, sortBy, priceMin, priceMax]);

  /* ── Sort dropdown outside click ── */
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  /* ── Category list ── */
  const categoryList = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach(p => map.set(p.categorySlug, (map.get(p.categorySlug) || 0) + 1));
    return Array.from(map.entries()).map(([slug, count]) => {
      const sample = products.find(p => p.categorySlug === slug);
      return { slug, label: sample?.category ?? slug, count };
    }).sort((a, b) => b.count - a.count);
  }, [products]);

  /* ── Category stock health (heat dots) ── */
  const categoryStockHealth = useMemo(() => {
    const map = new Map<string, "green" | "yellow" | "red">();
    categoryList.forEach(({ slug }) => {
      const catProds = products.filter(p => p.categorySlug === slug);
      const ratio    = catProds.filter(p => p.stock > 0).length / (catProds.length || 1);
      map.set(slug, ratio >= 0.7 ? "green" : ratio > 0 ? "yellow" : "red");
    });
    return map;
  }, [products, categoryList]);

  /* ── Price nums ── */
  const priceMinNum = priceMin !== "" ? parseFloat(priceMin) : null;
  const priceMaxNum = priceMax !== "" ? parseFloat(priceMax) : null;

  /* ── Base-filtered (no spec filter) for zero-count computation ── */
  const baseFiltered = useMemo(() => {
    let list = products;
    if (category)    list = list.filter(p => p.categorySlug === category);
    if (inStockOnly) list = list.filter(p => p.stock > 0);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.shortDescription.toLowerCase().includes(q) || p.tags.some(t => t.includes(q)) || p.specs.some(s => s.value.toLowerCase().includes(q)));
    }
    if (priceMinNum !== null) list = list.filter(p => (p.salePrice ?? p.basePrice) * 110 >= priceMinNum);
    if (priceMaxNum !== null) list = list.filter(p => (p.salePrice ?? p.basePrice) * 110 <= priceMaxNum);
    return list;
  }, [products, category, inStockOnly, search, priceMinNum, priceMaxNum]);

  /* ── Spec frequency from base-filtered (for context-aware + zero-count) ── */
  const specFrequency = useMemo(() => {
    const freq: Record<string, Record<string, number>> = {};
    baseFiltered.forEach(p => {
      p.specs.forEach(s => {
        if (!freq[s.name]) freq[s.name] = {};
        freq[s.name][s.value] = (freq[s.name][s.value] || 0) + 1;
      });
    });
    return freq;
  }, [baseFiltered]);

  /* ── Spec groups sorted by frequency ── */
  const specGroups = useMemo(() => {
    return Object.entries(specFrequency)
      .map(([name, values]) => ({
        name,
        total: Object.values(values).reduce((s, n) => s + n, 0),
        values: Object.entries(values).sort((a, b) => b[1] - a[1]).map(([v, count]) => ({
          v, count, zero: false,
        })),
      }))
      .sort((a, b) => b.total - a.total);
  }, [specFrequency]);

  /* ── Context-aware relevant spec names ── */
  const relevantSpecNames: string[] | null = category
    ? (CATEGORY_RELEVANT_SPECS[category] ?? null)
    : null;

  /* ── Visible spec groups in sidebar ── */
  const sidebarSpecGroups = useMemo(() => {
    if (!category) return []; // All Hardware: no spec groups (only cat + price + brand)
    const relevant = relevantSpecNames ?? [];
    // Keep groups that are relevant, ordered by relevantSpecNames order
    const ordered = relevant
      .map(n => specGroups.find(g => g.name === n))
      .filter(Boolean) as typeof specGroups;
    // Add any remaining groups not in relevant list (fallback)
    const extra = specGroups.filter(g => !relevant.includes(g.name));
    return [...ordered, ...extra];
  }, [category, specGroups, relevantSpecNames]);

  const smartHeader = category === "gpus" ? "VRAM" : category === "psus" ? "Wattage" : null;

  /* ── Brand group (always shown when category selected) ── */
  const brandGroup = useMemo(() => specGroups.find(g => g.name === "Brand"), [specGroups]);

  /* ── Compatibility engine ── */
  const cpuSocket = useMemo(() => {
    const cpu = compareList.find(p => p.categorySlug === "cpus");
    return cpu?.specs.find(s => s.name === "Socket")?.value ?? null;
  }, [compareList]);

  /* ── Full filtered + sorted products ── */
  const filteredProducts = useMemo(() => {
    let list = baseFiltered;

    if (selectedSpecs.size > 0) {
      const selected = Array.from(selectedSpecs);
      list = list.filter(p => {
        const allVals = p.specs.map(s => s.value);
        return selected.every(sv => allVals.includes(sv));
      });
    }

    if (sortBy === "price_asc")    list = [...list].sort((a, b) => (a.salePrice ?? a.basePrice) - (b.salePrice ?? b.basePrice));
    if (sortBy === "price_desc")   list = [...list].sort((a, b) => (b.salePrice ?? b.basePrice) - (a.salePrice ?? a.basePrice));
    if (sortBy === "name_asc")     list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "most_reviewed") list = [...list].sort((a, b) => (reviewsMap.get(b.id)?.length || 0) - (reviewsMap.get(a.id)?.length || 0));

    return list;
  }, [baseFiltered, selectedSpecs, sortBy, reviewsMap]);

  /* ── Recommended (analytics-based) ── */
  const recommended = useMemo(() => {
    return Object.entries(analytics)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id]) => products.find(p => p.id === Number(id)))
      .filter(Boolean) as LocalProduct[];
  }, [analytics, products]);

  const totalPages   = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage     = Math.min(currentPage, totalPages);
  const startIdx     = (safePage - 1) * ITEMS_PER_PAGE;
  const endIdx       = Math.min(startIdx + ITEMS_PER_PAGE, filteredProducts.length);
  const pagedProducts = filteredProducts.slice(startIdx, endIdx);

  /* ── Handlers ── */
  const toggleSpec = useCallback((value: string) => {
    setSelectedSpecs(prev => {
      const next = new Set(prev);
      next.has(value) ? next.delete(value) : next.add(value);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => {
    setCategory("");
    setSelectedSpecs(new Set());
    setInStockOnly(false);
    setPriceMin(""); setPriceMax("");
    setPriceMinDraft(""); setPriceMaxDraft("");
    window.history.pushState({}, "", "/products");
  }, []);

  const handleCompareToggle = useCallback((p: LocalProduct) => {
    setCompareList(prev => {
      if (prev.find(x => x.id === p.id)) return prev.filter(x => x.id !== p.id);
      if (prev.length >= 3) { toast({ title: "Compare Limit", description: "Max 3 items.", variant: "destructive" }); return prev; }
      return [...prev, p];
    });
  }, [toast]);

  const trackClick = useCallback((id: number) => {
    setAnalytics(prev => {
      const next = { ...prev, [id]: (prev[id] || 0) + 1 };
      saveAnalytics(next);
      return next;
    });
  }, []);

  const hasActiveFilters = !!category || selectedSpecs.size > 0 || inStockOnly || priceMinNum !== null || priceMaxNum !== null;
  const activeFilterCount = (category ? 1 : 0) + selectedSpecs.size + (inStockOnly ? 1 : 0) + (priceMinNum !== null ? 1 : 0) + (priceMaxNum !== null ? 1 : 0);

  /* ─────────────────────────── FILTER SIDEBAR ─────────────────────────── */
  const FilterSidebar = () => (
    <div className="space-y-5">
      {/* Global filter quick-search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/50" />
        <input
          type="text"
          placeholder='Search filters, e.g. "DDR5"...'
          value={globalSidebarSearch}
          onChange={e => setGlobalSidebarSearch(e.target.value)}
          className="w-full pl-8 pr-3 py-1.5 bg-background border border-border/60 rounded-sm font-mono text-[10px] focus:outline-none focus:border-primary/60 placeholder:text-muted-foreground/40"
        />
        {globalSidebarSearch && (
          <button onClick={() => setGlobalSidebarSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
            <X className="w-3 h-3 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* Active filter chips inside sidebar */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-1.5 pb-2 border-b border-border/30">
          <button onClick={clearFilters} className="font-mono text-[10px] uppercase text-destructive hover:text-destructive/80 tracking-widest transition-colors">
            CLEAR ALL
          </button>
          {category && <FilterChip label={`CAT: ${category.toUpperCase()}`} onRemove={() => { setCategory(""); window.history.pushState({}, "", "/products"); }} />}
          {Array.from(selectedSpecs).map(v => <FilterChip key={v} label={v} onRemove={() => toggleSpec(v)} />)}
          {inStockOnly && <FilterChip label="IN STOCK" onRemove={() => setInStockOnly(false)} />}
          {priceMinNum !== null && <FilterChip label={`MIN ${priceMinNum}৳`} onRemove={() => { setPriceMin(""); setPriceMinDraft(""); }} />}
          {priceMaxNum !== null && <FilterChip label={`MAX ${priceMaxNum}৳`} onRemove={() => { setPriceMax(""); setPriceMaxDraft(""); }} />}
        </div>
      )}

      {/* ── PRIMARY ── */}
      <div className="space-y-1">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/50 mb-2">─── PRIMARY</p>

        {/* Categories */}
        <div>
          <div className="flex justify-between items-center border-b border-border/50 pb-2 mb-2">
            <h3 className="font-heading font-bold uppercase tracking-wider text-xs">Categories</h3>
          </div>
          <ul className="space-y-1 font-mono text-xs">
            <li>
              <button
                onClick={() => { setCategory(""); window.history.pushState({}, "", "/products"); }}
                className={`w-full text-left flex justify-between items-center py-1 transition-colors ${!category ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span className="uppercase">All Hardware</span>
                <span className="opacity-50">[{products.length}]</span>
              </button>
            </li>
            {categoryList.map(c => {
              const Icon   = CATEGORY_ICONS[c.slug] ?? Terminal;
              const health = categoryStockHealth.get(c.slug) ?? "green";
              return (
                <li key={c.slug}>
                  <button
                    onClick={() => { setCategory(c.slug); window.history.pushState({}, "", `/products?category=${c.slug}`); }}
                    className={`w-full text-left flex items-center gap-1.5 py-1 transition-colors ${category === c.slug ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <Icon className="w-3 h-3 shrink-0 opacity-70" />
                    <span className="uppercase flex-1">{c.label}</span>
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${health === "green" ? "bg-green-400" : health === "yellow" ? "bg-yellow-400" : "bg-destructive"}`} />
                    <span className="opacity-50 ml-1">[{c.count}]</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Price Range */}
        <div className="pt-3">
          <h3 className="font-heading font-bold uppercase tracking-wider border-b border-border/50 pb-2 mb-3 text-xs">Price Range (৳)</h3>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="number" placeholder="Min ৳" value={priceMinDraft}
                onChange={e => setPriceMinDraft(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { setPriceMin(priceMinDraft); setPriceMax(priceMaxDraft); } }}
                className="flex-1 bg-background border border-border rounded-sm px-2 py-1.5 font-mono text-xs focus:outline-none focus:border-primary transition-colors"
              />
              <span className="text-muted-foreground font-mono text-xs">—</span>
              <input
                type="number" placeholder="Max ৳" value={priceMaxDraft}
                onChange={e => setPriceMaxDraft(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { setPriceMin(priceMinDraft); setPriceMax(priceMaxDraft); } }}
                className="flex-1 bg-background border border-border rounded-sm px-2 py-1.5 font-mono text-xs focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <button
              onClick={() => { setPriceMin(priceMinDraft); setPriceMax(priceMaxDraft); }}
              className="w-full bg-primary/10 border border-primary/30 text-primary font-mono text-[10px] uppercase tracking-widest py-1.5 rounded-sm hover:bg-primary/20 transition-colors"
            >
              Apply Range
            </button>
          </div>
        </div>
      </div>

      {/* ── PERFORMANCE (only when category selected) ── */}
      {category && (
        <div className="space-y-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground/50">─── PERFORMANCE</p>

          {/* Smart header */}
          {smartHeader && (
            <div className="flex items-center gap-2 px-2 py-1.5 border border-primary/30 bg-primary/5 rounded-sm">
              <Zap className="w-3 h-3 text-primary" />
              <span className="font-mono text-[10px] uppercase tracking-widest text-primary">{smartHeader} Filter Active</span>
            </div>
          )}

          {/* Brand always first when category selected */}
          {brandGroup && (
            <SpecGroup
              name={brandGroup.name}
              values={brandGroup.values.map(({ v, count }) => ({
                v, count,
                zero: !baseFiltered.some(p => p.specs.some(s => s.name === "Brand" && s.value === v)),
              }))}
              selected={selectedSpecs}
              onToggle={toggleSpec}
              highlight={false}
              defaultOpen={true}
              globalSearch={globalSidebarSearch}
            />
          )}

          {/* Context-aware spec groups (excluding Brand) */}
          {sidebarSpecGroups
            .filter(g => g.name !== "Brand")
            .map((group, i) => {
              const isPerf = PERFORMANCE_SPEC_KEYS.has(group.name);
              return (
                <SpecGroup
                  key={group.name}
                  name={group.name}
                  values={group.values.map(({ v, count }) => ({
                    v, count,
                    zero: !baseFiltered.some(p => p.specs.some(s => s.name === group.name && s.value === v)),
                  }))}
                  selected={selectedSpecs}
                  onToggle={toggleSpec}
                  highlight={group.name === smartHeader}
                  defaultOpen={i < 2 && isPerf}
                  globalSearch={globalSidebarSearch}
                />
              );
            })}
        </div>
      )}

      {/* ── Availability ── */}
      <div>
        <h3 className="font-heading font-bold uppercase tracking-wider border-b border-border/50 pb-2 mb-3 text-xs">Availability</h3>
        <label className="flex items-center gap-3 cursor-pointer">
          <div className="w-4 h-4 border border-border bg-background rounded-sm flex items-center justify-center hover:border-primary transition-colors">
            <input type="checkbox" className="sr-only" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)} />
            {inStockOnly && <div className="w-2.5 h-2.5 bg-primary rounded-sm" />}
          </div>
          <span className="font-mono text-xs text-muted-foreground uppercase tracking-wide hover:text-foreground transition-colors">In Stock Only</span>
        </label>
      </div>
    </div>
  );

  /* ─────────────────────────── RENDER ─────────────────────────────────── */
  return (
    <Layout>
      {/* Detail Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            allProducts={products}
            reviews={reviews}
            usernames={usernames}
            onClose={() => setSelectedProduct(null)}
            onAddReview={addReview}
          />
        )}
      </AnimatePresence>

      {/* Compare Modal */}
      {compareOpen && compareList.length >= 2 && (
        <CompareModal items={compareList} onClose={() => setCompareOpen(false)} />
      )}

      {/* Compare floating bar */}
      <AnimatePresence>
        {compareList.length > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-card border border-primary/50 shadow-[0_0_30px_var(--glow-20)] px-5 py-3 rounded-sm"
          >
            <GitCompareArrows className="w-4 h-4 text-primary" />
            <span className="font-mono text-xs text-muted-foreground uppercase">{compareList.length} / 3 selected</span>
            {compareList.length >= 2 && (
              <button onClick={() => setCompareOpen(true)} className="bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest px-4 py-1.5 rounded-sm hover:bg-primary/90 transition-colors">
                Compare Now
              </button>
            )}
            <button onClick={() => setCompareList([])} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile filter drawer (full-screen on < lg) */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.div
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.25 }}
              className="absolute inset-y-0 left-0 w-80 bg-card border-r border-border p-6 overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between mb-6">
                <span className="font-heading font-bold uppercase">Filters</span>
                <button onClick={() => setMobileOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              {FilterSidebar()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Terminal className="w-4 h-4 text-primary" />
              <span className="font-mono text-xs text-primary uppercase tracking-widest">Hardware Registry</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-heading font-bold uppercase tracking-tighter">
              Hardware <span className="text-primary">Catalog</span>
            </h1>
            <p className="text-muted-foreground font-mono text-sm mt-2">
              {isFiltering
                ? <span className="text-primary animate-pulse">[ DECRYPTING DATABASE... ]</span>
                : <>{filteredProducts.length} COMPONENTS IN REGISTRY</>
              }
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search catalog..."
                value={rawSearch}
                onChange={e => setRawSearch(e.target.value)}
                className="pl-9 pr-4 py-2 bg-card border border-border rounded-sm font-mono text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-all w-48 focus:w-64"
              />
              {rawSearch && (
                <button onClick={() => setRawSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                  <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>

            {/* Mobile filter button (hidden on lg+) */}
            <button
              className="lg:hidden relative flex items-center gap-2 px-3 py-2 border border-border rounded-sm font-mono text-xs"
              onClick={() => setMobileOpen(true)}
            >
              <Filter className="w-4 h-4" /> FILTERS
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-primary-foreground text-[9px] font-bold rounded-full flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Sort */}
            <div ref={sortRef} className="relative">
              <button
                onClick={() => setSortOpen(o => !o)}
                className="flex items-center gap-2 border border-border bg-card rounded-sm px-3 py-2 font-mono text-xs uppercase text-foreground hover:border-primary/50 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
                {SORT_LABELS[sortBy]}
                <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${sortOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                    className="absolute right-0 top-full mt-1 z-50 min-w-[200px] bg-card border border-border rounded-sm shadow-lg overflow-hidden"
                  >
                    {(Object.keys(SORT_LABELS) as SortOption[]).map(opt => (
                      <button
                        key={opt}
                        onClick={() => { setSortBy(opt); setSortOpen(false); }}
                        className={`w-full text-left px-4 py-2.5 font-mono text-xs uppercase transition-colors ${sortBy === opt ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted/50"}`}
                      >
                        {SORT_LABELS[opt]}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Active filter chips (main content area) */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-2 mb-6">
            {category && <FilterChip label={`CAT: ${category.toUpperCase()}`} onRemove={() => { setCategory(""); window.history.pushState({}, "", "/products"); }} />}
            {Array.from(selectedSpecs).map(v => <FilterChip key={v} label={v} onRemove={() => toggleSpec(v)} />)}
            {inStockOnly && <FilterChip label="IN STOCK" onRemove={() => setInStockOnly(false)} />}
            {priceMinNum !== null && <FilterChip label={`MIN ${priceMinNum}৳`} onRemove={() => { setPriceMin(""); setPriceMinDraft(""); }} />}
            {priceMaxNum !== null && <FilterChip label={`MAX ${priceMaxNum}৳`} onRemove={() => { setPriceMax(""); setPriceMaxDraft(""); }} />}
          </div>
        )}

        {/* Layout: sidebar + grid */}
        <div className="flex flex-col lg:flex-row gap-10">
          <aside className="hidden lg:block w-60 shrink-0">
            {FilterSidebar()}
          </aside>

          <div className="flex-1 min-w-0">
            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array(12).fill(0).map((_, i) => (
                  <div key={i} className="bg-card border border-border rounded-sm overflow-hidden animate-pulse">
                    <div className="aspect-[4/3] bg-muted" />
                    <div className="p-4 space-y-2">
                      <div className="h-2 bg-muted rounded w-1/3" />
                      <div className="h-3 bg-muted rounded w-full" />
                      <div className="h-3 bg-muted rounded w-2/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border rounded-sm bg-card/20 text-center">
                <Terminal className="w-10 h-10 text-muted-foreground mb-4" />
                <h3 className="font-heading text-xl font-bold uppercase mb-2">No Components Found</h3>
                <p className="font-mono text-sm text-muted-foreground mb-6">Adjust parameters to locate hardware in registry.</p>
                <button onClick={clearFilters} className="text-primary font-mono text-xs hover:underline uppercase tracking-widest">
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="relative">
                {/* DECRYPTING overlay */}
                <AnimatePresence>
                  {isFiltering && (
                    <motion.div
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="absolute inset-0 z-30 bg-background/80 backdrop-blur-[2px] flex items-center justify-center rounded-sm pointer-events-none"
                    >
                      <div className="text-center">
                        <div className="font-mono text-primary text-sm tracking-widest animate-pulse">[ DECRYPTING SECTOR DATA... ]</div>
                        <div className="font-mono text-xs text-muted-foreground mt-1">{filteredProducts.length} records found</div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Product grid — staggered entrance */}
                <div ref={gridRef} className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                  {pagedProducts.map((p, index) => {
                    const compatScore = cpuSocket
                      ? (p.categorySlug === "motherboards"
                          ? (p.specs.find(s => s.name === "Socket")?.value === cpuSocket ? "compatible" : "incompatible")
                          : "neutral")
                      : "neutral";
                    return (
                      <OfflineProductCard
                        key={p.id}
                        product={p}
                        index={index}
                        inCompare={!!compareList.find(x => x.id === p.id)}
                        compareDisabled={compareList.length >= 3}
                        onCompareToggle={handleCompareToggle}
                        onClickTrack={trackClick}
                        onSimulatePurchase={handleSimulatePurchase}
                        onOpenDetail={setSelectedProduct}
                        compatScore={compatScore}
                        avgRating={avgRatingMap.get(p.id) ?? null}
                      />
                    );
                  })}
                </div>

                {/* ── SECTOR PAGINATION (V16) ── */}
                {filteredProducts.length > 0 && (
                  <div className="mt-10 space-y-3">
                    {/* Sector stats */}
                    <p className="text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      DISPLAYING UPLINKS {startIdx + 1}–{endIdx} OF {filteredProducts.length}
                      <span className="ml-3 text-muted-foreground/50">· ← → KEYS TO NAVIGATE</span>
                    </p>

                    {/* Pagination bar */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {/* FIRST */}
                        {totalPages > 5 && (
                          <motion.button whileTap={{ scale: 0.93 }}
                            onClick={() => setCurrentPage(1)}
                            disabled={safePage === 1}
                            className="px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-all rounded-sm disabled:opacity-30"
                          >FIRST</motion.button>
                        )}
                        {/* PREV */}
                        <motion.button whileTap={{ scale: 0.93 }}
                          onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                          disabled={safePage === 1}
                          className="px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-all rounded-sm disabled:opacity-30"
                        >← PREV</motion.button>

                        {/* Page numbers */}
                        {Array.from({ length: totalPages }, (_, i) => i + 1)
                          .filter(n => {
                            if (totalPages <= 7) return true;
                            return n === 1 || n === totalPages || Math.abs(n - safePage) <= 2;
                          })
                          .reduce<(number | "...")[]>((acc, n, idx, arr) => {
                            if (idx > 0 && n - (arr[idx - 1] as number) > 1) acc.push("...");
                            acc.push(n);
                            return acc;
                          }, [])
                          .map((item, i) =>
                            item === "..." ? (
                              <span key={`ellipsis-${i}`} className="px-1 font-mono text-muted-foreground text-xs">…</span>
                            ) : (
                              <motion.button
                                key={item}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={() => setCurrentPage(item as number)}
                                title={`PREVIEW SECTOR ${item}`}
                                className={`w-9 h-9 border font-mono text-[11px] uppercase tracking-widest transition-all rounded-sm ${
                                  safePage === item
                                    ? "border-primary bg-primary/10 text-primary shadow-[0_0_12px_hsl(var(--primary)/0.3)]"
                                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
                                }`}
                              >
                                {String(item).padStart(2, "0")}
                              </motion.button>
                            )
                          )
                        }

                        {/* NEXT */}
                        <motion.button whileTap={{ scale: 0.93 }}
                          onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                          disabled={safePage === totalPages}
                          className="px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-all rounded-sm disabled:opacity-30"
                        >NEXT →</motion.button>
                        {/* LAST */}
                        {totalPages > 5 && (
                          <motion.button whileTap={{ scale: 0.93 }}
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={safePage === totalPages}
                            className="px-3 py-2 border border-border font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-all rounded-sm disabled:opacity-30"
                          >LAST</motion.button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── RECOMMENDED CAROUSEL (V12 Phase 4 — bottom, horizontal scroll) ── */}
        {recommended.length > 0 && !category && !search && selectedSpecs.size === 0 && (
          <div className="mt-16 border-t border-border/30 pt-10">
            <div className="flex items-center gap-2 mb-5">
              <Star className="w-4 h-4 text-primary" />
              <h2 className="font-heading font-bold uppercase tracking-wider text-sm">Recommended For You</h2>
              <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest border border-border px-2 py-0.5 rounded-sm">Based on activity</span>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-3" style={{ scrollbarWidth: "thin" }}>
              {recommended.map(p => {
                const rp = p.salePrice ?? p.basePrice;
                const ra = avgRatingMap.get(p.id) ?? null;
                return (
                  <motion.div
                    key={p.id}
                    whileHover={{ y: -2 }}
                    onClick={() => { trackClick(p.id); setSelectedProduct(p); }}
                    className="flex-none w-36 bg-card border border-border/50 rounded-sm overflow-hidden hover:border-primary/40 transition-colors cursor-pointer shrink-0"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <img
                        src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/400/300`}
                        alt={p.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                        onError={e => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${p.id}/400/300`; }}
                      />
                    </div>
                    <div className="p-2">
                      <p className="font-heading font-bold text-[10px] uppercase leading-tight line-clamp-2">{p.name}</p>
                      <p className="font-mono text-[11px] text-primary mt-1 font-bold">{formatPrice(rp)}</p>
                      {ra !== null && (
                        <div className="flex items-center gap-1 mt-1">
                          <Star className="w-2.5 h-2.5 text-yellow-400 fill-yellow-400" />
                          <span className="font-mono text-[9px] text-muted-foreground">{ra.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}
