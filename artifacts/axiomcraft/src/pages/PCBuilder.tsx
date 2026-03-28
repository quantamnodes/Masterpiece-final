import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Layout } from "@/components/layout/Layout";
import { useAxiomData } from "@/hooks/use-axiom-data";
import type { LocalProduct } from "@/types/product";
import {
  Cpu, Monitor, MemoryStick, HardDrive, Zap, ShoppingCart,
  CheckCircle, ChevronDown, ChevronUp, Sparkles, X, Plus,
} from "lucide-react";
import { useCartManager } from "@/hooks/use-cart-manager";
import { useToast } from "@/hooks/use-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

type BuildSlot = "cpu" | "gpu" | "motherboard" | "memory" | "storage" | "psu";

interface SelectedComponents {
  cpu?: number;
  gpu?: number;
  motherboard?: number;
  memory?: number;
  storage?: number;
  psu?: number;
}

// ─── Slot config ─────────────────────────────────────────────────────────────
// `categorySlug` must match the categorySlug values in your product data.
// If the slug changes in the database, update it here — one place only.

const SLOT_CONFIG: Record<
  BuildSlot,
  { label: string; icon: React.ElementType; categorySlug: string; description: string }
> = {
  cpu:         { label: "Processor",     icon: Cpu,         categorySlug: "cpus",          description: "The brain of your build" },
  gpu:         { label: "Graphics Card", icon: Monitor,      categorySlug: "gpus",          description: "Drives every pixel" },
  motherboard: { label: "Motherboard",   icon: Zap,          categorySlug: "motherboards",  description: "The foundation" },
  memory:      { label: "Memory",        icon: MemoryStick,  categorySlug: "memory",        description: "Fuel for workloads" },
  storage:     { label: "Storage",       icon: HardDrive,    categorySlug: "storage",       description: "Speed & capacity" },
  psu:         { label: "Power Supply",  icon: Zap,          categorySlug: "psus",          description: "Clean stable power" },
};

const ALL_SLOTS: BuildSlot[] = ["cpu", "gpu", "motherboard", "memory", "storage", "psu"];

// ─── Preset builds ────────────────────────────────────────────────────────────
// Each preset defines which slots to fill. When applied, it picks the first
// available in-stock product for each slot from the product catalogue.

const PRESET_BUILDS: Array<{
  name: string;
  description: string;
  colorClass: string;
  accentClass: string;
  slots: BuildSlot[];
}> = [
  {
    name: "NEURAL ENTRY",
    description: "Solid 1080p gaming & productivity",
    colorClass: "border-slate-400/30 bg-slate-400/5",
    accentClass: "text-slate-300",
    slots: ["cpu", "gpu", "motherboard", "memory", "storage"],
  },
  {
    name: "APEX WORKSTATION",
    description: "4K gaming + creative professional",
    colorClass: "border-primary/30 bg-primary/5",
    accentClass: "text-primary",
    slots: ["cpu", "gpu", "motherboard", "memory", "storage", "psu"],
  },
  {
    name: "SERVER NODE",
    description: "Maximum core count & ECC support",
    colorClass: "border-yellow-400/30 bg-yellow-400/5",
    accentClass: "text-yellow-400",
    slots: ["cpu", "motherboard", "memory", "storage", "psu"],
  },
];

// ─── ComponentSlot ────────────────────────────────────────────────────────────

function ComponentSlot({
  slot,
  selectedId,
  onSelect,
  products,
  isLoading,
}: {
  slot: BuildSlot;
  selectedId?: number;
  onSelect: (id: number | undefined) => void;
  products: LocalProduct[];
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cfg = SLOT_CONFIG[slot];
  const Icon = cfg.icon;
  const selected = products.find((p) => p.id === selectedId);

  return (
    <div className="border border-border bg-card rounded-sm overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center gap-4 p-5 hover:bg-muted/20 transition-colors ${selected ? "border-b border-border" : ""}`}
      >
        <div
          className={`w-10 h-10 flex items-center justify-center rounded-sm border shrink-0 ${
            selected ? "border-primary/50 bg-primary/10" : "border-border bg-muted/20"
          }`}
        >
          <Icon className={`w-5 h-5 ${selected ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <div className="flex-1 text-left">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            {cfg.label}
          </p>
          {selected ? (
            <p className="font-heading font-bold text-sm text-foreground">{selected.name}</p>
          ) : (
            <p className="font-sans text-sm text-muted-foreground">{cfg.description}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {selected && (
            <span className="font-mono text-sm font-bold text-primary">
              ${(selected.salePrice ?? selected.basePrice).toLocaleString()}
            </span>
          )}
          {selected && (
            <button
              onClick={(e) => { e.stopPropagation(); onSelect(undefined); }}
              className="p-1 text-muted-foreground hover:text-destructive transition-colors"
              aria-label="Remove selection"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {open ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="slot-panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="p-3 space-y-1.5 max-h-72 overflow-y-auto">
              {isLoading ? (
                <p className="font-mono text-xs text-muted-foreground text-center py-6">
                  Loading…
                </p>
              ) : products.length === 0 ? (
                <p className="font-mono text-xs text-muted-foreground text-center py-6">
                  No {cfg.label} in catalogue
                </p>
              ) : (
                products.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { onSelect(p.id); setOpen(false); }}
                    className={`w-full flex items-center gap-3 p-3 rounded-sm text-left transition-colors ${
                      p.id === selectedId
                        ? "bg-primary/10 border border-primary/30"
                        : "hover:bg-muted/30 border border-transparent"
                    }`}
                  >
                    <img
                      src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/60/60`}
                      alt={p.name}
                      className="w-10 h-10 object-cover rounded-sm bg-muted shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-heading font-bold text-xs truncate">{p.name}</p>
                      <p className="font-mono text-xs text-muted-foreground truncate">
                        {p.shortDescription?.slice(0, 55)}
                      </p>
                      {p.stock <= 3 && p.stock > 0 && (
                        <p className="font-mono text-[10px] text-amber-400 mt-0.5">
                          Only {p.stock} left
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-bold text-primary">
                        ${(p.salePrice ?? p.basePrice).toLocaleString()}
                      </p>
                      {p.salePrice && (
                        <p className="font-mono text-[10px] line-through text-muted-foreground">
                          ${p.basePrice.toLocaleString()}
                        </p>
                      )}
                      {p.id === selectedId && (
                        <CheckCircle className="w-3.5 h-3.5 text-primary ml-auto mt-1" />
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── PCBuilder page ───────────────────────────────────────────────────────────

export default function PCBuilder() {
  const [selected, setSelected] = useState<SelectedComponents>({});
  const { addToCart } = useCartManager();
  const { toast } = useToast();
  const { products: allProducts, isLoading } = useAxiomData();

  // Derive per-slot product lists from the catalogue.
  // Filtering is pure — no hardcoded product IDs, only categorySlug matching.
  const productsBySlot = useMemo<Record<BuildSlot, LocalProduct[]>>(() => {
    const result = {} as Record<BuildSlot, LocalProduct[]>;
    for (const slot of ALL_SLOTS) {
      result[slot] = allProducts.filter(
        (p) => p.categorySlug === SLOT_CONFIG[slot].categorySlug && p.stock > 0
      );
    }
    return result;
  }, [allProducts]);

  const setSlot = (slot: BuildSlot, id: number | undefined) =>
    setSelected((s) => ({ ...s, [slot]: id }));

  // Apply a preset: populate slots with the first available product for each slot
  const applyPreset = (preset: (typeof PRESET_BUILDS)[0]) => {
    const next: SelectedComponents = {};
    let filled = 0;
    for (const slot of preset.slots) {
      const first = productsBySlot[slot]?.[0];
      if (first) { next[slot] = first.id; filled++; }
    }
    // Clear slots not in preset
    for (const slot of ALL_SLOTS) {
      if (!preset.slots.includes(slot)) next[slot] = undefined;
    }
    setSelected(next);
    toast({
      title: `${preset.name} LOADED`,
      description: filled > 0
        ? `${filled} components auto-selected. Customize below.`
        : "No products found in catalogue — add products first.",
      className: "bg-card border-primary",
    });
  };

  // Summary data derived from selection
  const summarySlots = ALL_SLOTS.map((slot) => {
    const id = selected[slot];
    const product = id != null ? productsBySlot[slot].find((p) => p.id === id) ?? allProducts.find((p) => p.id === id) : undefined;
    return { slot, product };
  });

  const total = summarySlots.reduce((sum, { product }) => {
    if (!product) return sum;
    return sum + (product.salePrice ?? product.basePrice);
  }, 0);

  const selectedCount = summarySlots.filter((s) => s.product).length;

  const handleAddAll = async () => {
    const toAdd = summarySlots.filter((s) => s.product);
    if (toAdd.length === 0) return;
    for (const { product } of toAdd) {
      if (product) await addToCart(product.id, 1);
    }
    toast({
      title: "BUILD ADDED TO CART",
      description: `${toAdd.length} components queued for deployment.`,
      className: "bg-card border-primary",
    });
  };

  return (
    <Layout>
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="relative pt-28 pb-12 border-b border-border overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--glow-6),transparent_60%)] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="inline-flex items-center gap-2 px-3 py-1 border border-primary/30 bg-primary/5 rounded-sm mb-6"
          >
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-mono tracking-widest text-primary uppercase">
              Build Configurator
            </span>
          </motion.div>
          <div className="max-w-3xl">
            {"BUILD YOUR RIG".split(" ").map((w, i) => (
              <motion.span
                key={w + i}
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                className={`inline-block mr-4 text-5xl md:text-7xl font-heading font-bold uppercase tracking-tighter ${
                  i === 2 ? "text-primary" : ""
                }`}
              >
                {w}
              </motion.span>
            ))}
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-4 text-muted-foreground font-mono"
          >
            Choose a pre-configured build below, or hand-pick every component.
          </motion.p>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* ── Preset builds ──────────────────────────────────────────────── */}
          <div className="mb-10">
            <h2 className="text-xl font-heading font-bold uppercase mb-1 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" /> Pre-Configured Builds
            </h2>
            <p className="font-mono text-xs text-muted-foreground mb-4">
              Click a preset to auto-fill slots with the first available components.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PRESET_BUILDS.map((preset) => (
                <motion.button
                  key={preset.name}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => applyPreset(preset)}
                  className={`border rounded-sm p-6 text-left cursor-pointer transition-all ${preset.colorClass}`}
                >
                  <h3 className={`font-heading font-bold uppercase text-lg mb-1 ${preset.accentClass}`}>
                    {preset.name}
                  </h3>
                  <p className="font-mono text-xs text-muted-foreground mb-3">
                    {preset.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {preset.slots.map((s) => (
                      <span
                        key={s}
                        className="font-mono text-xs px-2 py-0.5 bg-background/50 border border-border rounded-sm text-muted-foreground"
                      >
                        {SLOT_CONFIG[s].label}
                      </span>
                    ))}
                  </div>
                  <p className={`mt-3 font-mono text-[10px] uppercase tracking-widest ${preset.accentClass} opacity-70`}>
                    Click to load →
                  </p>
                </motion.button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* ── Component slots ──────────────────────────────────────────── */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-heading font-bold uppercase">
                  Select Components
                </h2>
                {selectedCount > 0 && (
                  <button
                    onClick={() => setSelected({})}
                    className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="w-3.5 h-3.5" /> Clear all
                  </button>
                )}
              </div>
              {ALL_SLOTS.map((slot) => (
                <ComponentSlot
                  key={slot}
                  slot={slot}
                  selectedId={selected[slot]}
                  onSelect={(id) => setSlot(slot, id)}
                  products={productsBySlot[slot]}
                  isLoading={isLoading}
                />
              ))}
            </div>

            {/* ── Build summary ─────────────────────────────────────────────── */}
            <div className="lg:sticky lg:top-28 space-y-4 h-fit">
              <div className="border border-border bg-card rounded-sm p-6">
                <h3 className="text-xl font-heading font-bold uppercase mb-5 flex items-center gap-2">
                  Build Summary
                  {selectedCount > 0 && (
                    <span className="ml-auto font-mono text-xs text-muted-foreground">
                      {selectedCount} / {ALL_SLOTS.length}
                    </span>
                  )}
                </h3>

                <div className="space-y-3 mb-6">
                  {summarySlots.map(({ slot, product }) => {
                    const cfg = SLOT_CONFIG[slot];
                    const Icon = cfg.icon;
                    return (
                      <div key={slot} className="flex items-start gap-2">
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            product ? "text-primary" : "text-muted-foreground/30"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-mono text-xs text-muted-foreground">
                            {cfg.label}
                          </p>
                          {product ? (
                            <p className="font-heading font-bold text-xs text-foreground truncate">
                              {product.name}
                            </p>
                          ) : (
                            <p className="font-mono text-xs text-muted-foreground/40">
                              — not selected
                            </p>
                          )}
                        </div>
                        {product ? (
                          <div className="text-right shrink-0">
                            <p className="font-mono text-xs font-bold text-primary">
                              ${(product.salePrice ?? product.basePrice).toLocaleString()}
                            </p>
                            <button
                              onClick={() => setSlot(slot, undefined)}
                              className="text-muted-foreground/40 hover:text-destructive transition-colors mt-0.5"
                              aria-label={`Remove ${cfg.label}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-muted-foreground/30 shrink-0">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Total */}
                <div className="border-t border-border pt-4 mb-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted-foreground uppercase tracking-widest">
                      Estimated Total
                    </span>
                    <span className="font-heading font-bold text-xl text-primary">
                      {total > 0 ? `$${total.toLocaleString()}` : "—"}
                    </span>
                  </div>
                  {selectedCount > 0 && selectedCount < ALL_SLOTS.length && (
                    <p className="font-mono text-[10px] text-muted-foreground/50 mt-1">
                      {ALL_SLOTS.length - selectedCount} slot{ALL_SLOTS.length - selectedCount !== 1 ? "s" : ""} remaining
                    </p>
                  )}
                </div>

                <motion.button
                  onClick={handleAddAll}
                  disabled={selectedCount === 0}
                  whileHover={selectedCount > 0 ? { scale: 1.02 } : {}}
                  whileTap={selectedCount > 0 ? { scale: 0.98 } : {}}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-primary text-primary-foreground font-heading font-bold uppercase tracking-wider rounded-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {selectedCount === 0
                    ? "Select Components"
                    : `Add ${selectedCount} to Cart`}
                </motion.button>

                {selectedCount > 0 && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={() => setSelected({})}
                    className="w-full mt-2 py-2 border border-border font-mono text-xs text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors rounded-sm flex items-center justify-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> Clear Build
                  </motion.button>
                )}
              </div>

              <div className="border border-primary/20 bg-primary/5 rounded-sm p-4">
                <p className="font-mono text-xs text-primary uppercase tracking-widest mb-2">
                  Compatibility Note
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  All components are validated for cross-compatibility before shipping.
                  Contact us for a build consultation.
                </p>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-1 font-mono text-xs text-primary mt-2 hover:underline"
                >
                  Talk to an engineer →
                </Link>
              </div>

              {/* Quick stats */}
              {selectedCount > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="border border-border bg-card rounded-sm p-4 space-y-2"
                >
                  <p className="font-mono text-xs uppercase text-muted-foreground tracking-widest">
                    Build Stats
                  </p>
                  <div className="flex justify-between font-mono text-xs">
                    <span className="text-muted-foreground">Components</span>
                    <span className="text-foreground">{selectedCount} selected</span>
                  </div>
                  <div className="flex justify-between font-mono text-xs">
                    <span className="text-muted-foreground">Build complete</span>
                    <span className={selectedCount === ALL_SLOTS.length ? "text-green-400" : "text-amber-400"}>
                      {selectedCount === ALL_SLOTS.length ? "Yes ✓" : `${Math.round((selectedCount / ALL_SLOTS.length) * 100)}%`}
                    </span>
                  </div>
                  {summarySlots.some((s) => s.product?.salePrice) && (
                    <div className="flex justify-between font-mono text-xs">
                      <span className="text-muted-foreground">Sale items</span>
                      <span className="text-primary">
                        {summarySlots.filter((s) => s.product?.salePrice).length} on sale
                      </span>
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
