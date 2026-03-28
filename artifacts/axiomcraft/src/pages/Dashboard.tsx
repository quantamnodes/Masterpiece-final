import { useState, useEffect, useCallback, useRef } from "react";
import { useUpload } from "@workspace/object-storage-web";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { useUserStore, isOwner } from "@/store/user-store";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Pencil, Trash2, Tag, X, Save, Lock, AlertTriangle, Check,
  ChevronDown, ChevronUp, Search, Package, DollarSign, ImageIcon, Layers,
  Building2, Key, Copy, ToggleLeft, ToggleRight, MapPin, Phone, User,
  BarChart3, TrendingUp, Activity, Star, SlidersHorizontal, Boxes,
  Upload, Loader2, Mail, MessageSquare, Inbox, Eye, EyeOff,
  BookType, ShoppingBag, Gamepad2, ShieldCheck, Download, Filter,
  BrainCircuit, KeyRound, Globe, FlaskConical, RefreshCw,
  Scan, Sparkles, Zap, ThumbsDown, ThumbsUp,
  Truck, Percent, Hash, Shield, Send, Cpu,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import {
  loadNexusConfig, saveNexusConfig, useNexusStore,
  type NexusConfig, type NexusDataSource, DEFAULT_CONFIG,
} from "@/stores/nexus-store";
import { useNexusImport, type DataType } from "@/hooks/use-nexus-import";
import {
  PROVIDERS, TASK_LABELS, pingProvider,
  readSwitchboard, writeSwitchboard, readVault,
  type ProviderId, type TaskId, type SwitchboardConfig, type PingResult,
} from "@/hooks/use-ai";
import {
  analyzeProductImage, generateProductDescription, analyzeReviewSentiment,
  type VisionManifest, type Sentiment, type SentimentResult,
} from "@/hooks/use-ai-ops";
import { readTitanCore, ensureTitanCore } from "@/lib/titan-core";
import { useLocalizationStore } from "@/stores/localization-store";
import { loadContactContent, saveContactContent, DEFAULT_CONTACT_CONTENT, type ContactContent } from "@/hooks/use-contact-content";
import { HomeEditorSection } from "@/components/dashboard/HomeEditorSection";

interface Branch {
  id: string;
  name: string;
  location: string;
  contact: string;
  active: boolean;
  createdAt: string;
}

interface AccessCode {
  id: string;
  code: string;
  role: string;
  branchId: string;
  label: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
}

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

const DEFAULT_LOGISTICS: LogisticsConfig = {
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

function loadLogistics(): LogisticsConfig {
  try {
    const raw = localStorage.getItem("axiom_logistics");
    if (raw) return { ...DEFAULT_LOGISTICS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_LOGISTICS };
}

function saveLogisticsLS(cfg: LogisticsConfig) {
  localStorage.setItem("axiom_logistics", JSON.stringify(cfg));
}

const LS_BRANCHES   = "axiom_branches";
const LS_CODES      = "axiom_access_codes";
const LS_INVENTORY  = "axiom_inventory";
const LS_SETTINGS   = "axiom_system_settings";
const LS_CATEGORIES = "axiom_categories";
const LS_AUDIT_LOG  = "axiom_audit_log";
const LS_BUNDLES    = "axiom_bundles";
const LS_COMPAT     = "axiom_compat_games";
const LS_COD        = "axiom_cod_settings";
const LS_BENEFITS   = "axiom_benefits";
const LS_LOGISTICS  = "axiom_logistics";

function loadBranches(): Branch[] {
  try { return JSON.parse(localStorage.getItem(LS_BRANCHES) || "[]"); } catch { return []; }
}
function saveBranchesLS(data: Branch[]) { localStorage.setItem(LS_BRANCHES, JSON.stringify(data)); }

function loadCodes(): AccessCode[] {
  try { return JSON.parse(localStorage.getItem(LS_CODES) || "[]"); } catch { return []; }
}
function saveCodesLS(data: AccessCode[]) { localStorage.setItem(LS_CODES, JSON.stringify(data)); }

function loadInventory(): Product[] {
  try { return JSON.parse(localStorage.getItem(LS_INVENTORY) || "[]"); } catch { return []; }
}
function saveInventory(data: Product[]) { localStorage.setItem(LS_INVENTORY, JSON.stringify(data)); }

function loadCategoriesFromLS(): Category[] {
  try {
    const raw = localStorage.getItem(LS_CATEGORIES);
    if (raw) {
      const arr = JSON.parse(raw) as Category[];
      if (arr.length > 0) return arr;
    }
  } catch {}
  return CATEGORIES.map((c, i) => ({ id: i + 1, name: c.label, slug: c.slug, description: "" }));
}
function saveCategoriesLS(data: Category[]) { localStorage.setItem(LS_CATEGORIES, JSON.stringify(data)); }

function appendAuditLog(operator: string, action: string) {
  try {
    const raw = localStorage.getItem(LS_AUDIT_LOG);
    const log: string[] = raw ? JSON.parse(raw) : [];
    log.unshift(`[${new Date().toISOString()}] — Operator ${operator} ${action}`);
    localStorage.setItem(LS_AUDIT_LOG, JSON.stringify(log.slice(0, 200)));
  } catch {}
}

function loadSettings(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(LS_SETTINGS) || "{}"); } catch { return {}; }
}
function saveSettings(data: Record<string, string>) { localStorage.setItem(LS_SETTINGS, JSON.stringify(data)); }

function deriveStockStatus(stock: number): string {
  if (stock === 0) return "OUT OF STOCK";
  if (stock < 5) return "CRITICAL STOCK";
  return "ACTIVE";
}

function exportJSON(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const API = import.meta.env.VITE_API_URL || `${import.meta.env.BASE_URL}api`;

const CATEGORIES: { slug: string; label: string }[] = [
  { slug: "gpus",         label: "GPUs" },
  { slug: "cpus",         label: "CPUs" },
  { slug: "motherboards", label: "Motherboards" },
  { slug: "memory",       label: "Memory" },
  { slug: "storage",      label: "Storage" },
  { slug: "psus",         label: "PSUs" },
  { slug: "cooling",      label: "Cooling" },
  { slug: "cases",        label: "Cases" },
  { slug: "peripherals",  label: "Peripherals" },
];

interface Product {
  id: number;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  basePrice: number;
  salePrice: number | null;
  stock: number;
  sku: string;
  imageUrl: string;
  badge: string | null;
  specs: Array<{ name: string; value: string }>;
  variants: unknown[];
  tags: string[];
}

interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  count?: number;
}

const EMPTY_FORM = {
  name: "", slug: "", categorySlug: "gpus", category: "Graphics Cards",
  shortDescription: "", description: "", basePrice: "", salePrice: "",
  stock: "0", sku: "", imageUrl: "", badge: "",
  specs: [{ name: "", value: "" }],
  performanceNotes: [] as Array<{ label: string; value: string }>,
};

type FormData = typeof EMPTY_FORM & {
  specs: Array<{ name: string; value: string }>;
  performanceNotes: Array<{ label: string; value: string }>;
};

function ProductImageField({ imageUrl, slug, onChange }: { imageUrl: string; slug: string; onChange: (url: string) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState("");
  const inputCls = "w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors";
  const labelCls = "block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5";

  const { uploadFile, isUploading, progress } = useUpload({
    onSuccess: (response) => {
      onChange(`/api/storage${response.objectPath}`);
      setUploadError("");
    },
    onError: (err) => setUploadError(err.message),
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setUploadError("Only PNG and JPG files are allowed.");
      return;
    }
    setUploadError("");
    await uploadFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const previewSrc = imageUrl || (slug ? `https://picsum.photos/seed/${slug}/400/300` : null);

  return (
    <div>
      <label className={labelCls}>
        Product Image <span className="text-muted-foreground/50 normal-case tracking-normal">URL or upload PNG/JPG</span>
      </label>
      <div className="flex gap-2">
        <input
          className={inputCls}
          value={imageUrl}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`https://picsum.photos/seed/${slug || "product"}/800/600`}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="shrink-0 flex items-center gap-2 px-4 py-2 border border-primary/40 bg-primary/10 text-primary font-mono text-xs uppercase tracking-widest rounded-sm hover:bg-primary/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          {isUploading ? `${progress}%` : "Upload"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
      {uploadError && <p className="mt-1 font-mono text-xs text-destructive">{uploadError}</p>}
      {previewSrc && (
        <div className="mt-2 flex items-center gap-3">
          <img
            src={previewSrc}
            alt="preview"
            className="w-20 h-16 object-cover rounded-sm border border-border bg-muted"
            onError={(e) => {
              if (slug) (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${slug}/400/300`;
            }}
          />
          <span className="font-mono text-xs text-muted-foreground">Image preview</span>
        </div>
      )}
    </div>
  );
}

function ProductForm({
  initial,
  onSave,
  onCancel,
  saving,
  availableCategories,
}: {
  initial?: Partial<FormData>;
  onSave: (data: FormData) => void;
  onCancel: () => void;
  saving: boolean;
  availableCategories: Category[];
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<FormData>({
    ...EMPTY_FORM,
    ...(initial || {}),
    specs: initial?.specs?.length ? initial.specs : [{ name: "", value: "" }],
    performanceNotes: (initial as any)?.performanceNotes || [],
    basePrice: initial?.basePrice !== undefined ? String(initial.basePrice) : "",
    salePrice: initial?.salePrice !== undefined && initial.salePrice !== null ? String(initial.salePrice) : "",
    stock: initial?.stock !== undefined ? String(initial.stock) : "0",
  });

  // ── Vision Scan state ──────────────────────────────────────────────────────
  const visionInputRef = useRef<HTMLInputElement>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionPreview, setVisionPreview] = useState<string | null>(null);
  const [visionManifest, setVisionManifest] = useState<VisionManifest | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);

  // ── Description generator state ────────────────────────────────────────────
  const [genDescLoading, setGenDescLoading] = useState(false);

  const setField = (k: keyof FormData, v: string) =>
    setForm((f) => {
      if (k === "categorySlug") {
        const cat = availableCategories.find((c) => c.slug === v);
        return { ...f, categorySlug: v, category: cat?.name || v };
      }
      /* Module 3 — SKU/Slug lock: auto-generate whenever name changes */
      if (k === "name") {
        const slug = v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const sku = `AXM-${v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}-${(initial?.sku?.slice(-4)) || Date.now().toString().slice(-4)}`;
        return { ...f, name: v, slug, sku };
      }
      return { ...f, [k]: v };
    });

  const setSpec = (i: number, field: "name" | "value", v: string) =>
    setForm((f) => {
      const specs = [...f.specs];
      specs[i] = { ...specs[i], [field]: v };
      return { ...f, specs };
    });

  const addSpec = () => setForm((f) => ({ ...f, specs: [...f.specs, { name: "", value: "" }] }));
  const removeSpec = (i: number) => setForm((f) => ({ ...f, specs: f.specs.filter((_, idx) => idx !== i) }));

  const setNote = (i: number, field: "label" | "value", v: string) =>
    setForm((f) => {
      const notes = [...f.performanceNotes];
      notes[i] = { ...notes[i], [field]: v };
      return { ...f, performanceNotes: notes };
    });
  const addNote = () => setForm((f) => ({ ...f, performanceNotes: [...f.performanceNotes, { label: "", value: "" }] }));
  const removeNote = (i: number) => setForm((f) => ({ ...f, performanceNotes: f.performanceNotes.filter((_, idx) => idx !== i) }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      specs: form.specs.filter((s) => s.name && s.value),
      performanceNotes: form.performanceNotes.filter((n) => n.label && n.value),
    });
  };

  // ── Vision scan handler ────────────────────────────────────────────────────
  const handleVisionScan = async (file: File) => {
    const vault = readVault();
    if (!vault.openai && !vault.gemini) {
      setVisionError("No vision-capable key found. Add an OpenAI or Gemini key in the Intelligence Hub.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      const base64 = dataUrl.split(",")[1];
      const mimeType = file.type;

      setVisionPreview(dataUrl);
      setVisionLoading(true);
      setVisionError(null);
      setVisionManifest(null);

      try {
        const result = await analyzeProductImage(
          base64,
          mimeType,
          (from, to) => {
            toast({
              title: `[!] PRIMARY LINK DOWN: SWITCHING TO SECONDARY UPLINK`,
              description: `${from.toUpperCase()} failed → Retrying with ${to.toUpperCase()}`,
              className: "bg-card border-amber-400/40",
            });
          }
        );
        setVisionManifest(result.data);
        if (result.fallbackUsed) {
          toast({ title: "UPLINK RESTORED", description: `Switched to ${result.provider.toUpperCase()} fallback.`, className: "bg-card border-primary" });
        }
      } catch (err: any) {
        setVisionError(err.message || "Vision scan failed. Check your API key and try again.");
      } finally {
        setVisionLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyVisionManifest = () => {
    if (!visionManifest) return;
    const cat = availableCategories.find((c) => c.slug === visionManifest.categorySlug);
    setForm((f) => ({
      ...f,
      name: visionManifest.name || f.name,
      categorySlug: visionManifest.categorySlug || f.categorySlug,
      category: cat?.name || visionManifest.categorySlug,
      shortDescription: visionManifest.shortDescription || f.shortDescription,
      specs: visionManifest.specs?.length ? visionManifest.specs : f.specs,
      slug: visionManifest.name
        ? visionManifest.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : f.slug,
    }));
    toast({ title: "AUTO-MANIFEST APPLIED", description: "Form fields populated from vision scan.", className: "bg-card border-primary" });
    setVisionManifest(null);
  };

  // ── Description generator ──────────────────────────────────────────────────
  const handleGenerateDesc = async () => {
    const vault = readVault();
    if (!vault.openai && !vault.gemini && !vault.groq && !vault.ollamaUrl) {
      toast({ title: "NO AI KEYS CONFIGURED", description: "Add at least one provider key in the Intelligence Hub.", variant: "destructive" });
      return;
    }
    setGenDescLoading(true);
    try {
      const result = await generateProductDescription(
        { name: form.name, category: form.category, specs: form.specs, shortDescription: form.shortDescription },
        (from, to) => {
          toast({
            title: "[!] PRIMARY LINK DOWN: SWITCHING TO SECONDARY UPLINK",
            description: `${from.toUpperCase()} → ${to.toUpperCase()}`,
            className: "bg-card border-amber-400/40",
          });
        }
      );
      setField("description", result.data);
      toast({ title: "DESCRIPTION GENERATED", description: `Via ${result.provider.toUpperCase()}${result.fallbackUsed ? " (fallback)" : ""}.`, className: "bg-card border-primary" });
    } catch (err: any) {
      toast({ title: "GENERATION FAILED", description: err.message, variant: "destructive" });
    } finally {
      setGenDescLoading(false);
    }
  };

  const inputCls = "w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors";
  const labelCls = "block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* ── AI VISION SCAN PANEL ── */}
      <div className="border border-primary/20 bg-primary/5 rounded-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="font-mono text-xs uppercase tracking-widest text-primary flex items-center gap-2">
            <Eye className="w-3.5 h-3.5" /> AI Vision Scan
            <span className="text-muted-foreground/50 normal-case tracking-normal font-normal">— upload a hardware photo to auto-fill this form</span>
          </p>
          <input
            ref={visionInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleVisionScan(f); e.target.value = ""; }}
          />
          <button
            type="button"
            disabled={visionLoading}
            onClick={() => visionInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-primary/40 text-primary font-mono text-[10px] uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-40"
          >
            {visionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Scan className="w-3 h-3" />}
            {visionLoading ? "Scanning…" : "Upload & Scan"}
          </button>
        </div>

        <AnimatePresence>
          {visionLoading && (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-3 py-3">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="font-mono text-xs text-primary uppercase tracking-widest">Analyzing hardware — sending to vision provider…</span>
            </motion.div>
          )}

          {visionError && (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-2 p-3 border border-destructive/30 bg-destructive/5 rounded-sm">
              <AlertTriangle className="w-3.5 h-3.5 text-destructive shrink-0" />
              <span className="font-mono text-[11px] text-destructive">{visionError}</span>
            </motion.div>
          )}

          {visionManifest && (
            <motion.div key="manifest" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="space-y-3">
              <div className="flex items-start gap-4">
                {visionPreview && (
                  <img src={visionPreview} alt="scanned" className="w-20 h-20 object-cover rounded-sm border border-primary/30" />
                )}
                <div className="flex-1 space-y-1.5">
                  <p className="font-heading font-bold text-sm">{visionManifest.name}</p>
                  <p className="font-mono text-[10px] text-primary uppercase tracking-widest">{visionManifest.categorySlug}</p>
                  <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">{visionManifest.shortDescription}</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {visionManifest.specs.map((s, i) => (
                      <span key={i} className="font-mono text-[9px] bg-primary/10 text-primary border border-primary/20 px-1.5 py-0.5 rounded-sm">
                        {s.name}: {s.value}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={applyVisionManifest}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-sm hover:bg-primary/90 transition-colors"
                >
                  <Zap className="w-3.5 h-3.5" /> Apply Auto-Manifest
                </button>
                <button
                  type="button"
                  onClick={() => { setVisionManifest(null); setVisionPreview(null); }}
                  className="font-mono text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}

          {!visionLoading && !visionManifest && !visionError && (
            <p className="font-mono text-[10px] text-muted-foreground/40 uppercase tracking-widest">
              Requires OpenAI (GPT-4o) or Gemini key in the Intelligence Hub vault.
            </p>
          )}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className={labelCls}>Product Name *</label>
          <input className={inputCls} value={form.name} onChange={(e) => setField("name", e.target.value)} placeholder="e.g. RTX 5090 Founders Edition" required />
        </div>
        <div>
          <label className={labelCls}>SKU *</label>
          <input className={inputCls} value={form.sku} onChange={(e) => setField("sku", e.target.value)} placeholder="AXM-RTX5090-001" required />
        </div>
        <div>
          <label className={labelCls}>Category *</label>
          <select className={inputCls} value={form.categorySlug} onChange={(e) => setField("categorySlug", e.target.value)}>
            {availableCategories.length === 0 && (
              <option value="">Loading categories…</option>
            )}
            {availableCategories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>URL Slug *</label>
          <input className={inputCls} value={form.slug} onChange={(e) => setField("slug", e.target.value)} placeholder="rtx-5090-fe" required />
        </div>
        <div>
          <label className={labelCls}>Base Price ($) *</label>
          <input
            className={`${inputCls} ${form.basePrice && (isNaN(parseFloat(form.basePrice)) || parseFloat(form.basePrice) <= 0) ? "border-destructive ring-1 ring-destructive/40" : ""}`}
            type="number" step="0.01" min="0" value={form.basePrice}
            onChange={(e) => setField("basePrice", e.target.value)}
            placeholder="1999.99" required
          />
          {form.basePrice && (isNaN(parseFloat(form.basePrice)) || parseFloat(form.basePrice) <= 0) && (
            <p className="font-mono text-[10px] text-destructive mt-1 uppercase tracking-wide">Invalid price — must be a positive number</p>
          )}
        </div>
        <div>
          <label className={labelCls}>Sale Price ($) <span className="text-muted-foreground/50 normal-case tracking-normal">optional</span></label>
          <input className={inputCls} type="number" step="0.01" min="0" value={form.salePrice} onChange={(e) => setField("salePrice", e.target.value)} placeholder="Leave empty for no discount" />
        </div>
        <div>
          <label className={labelCls}>Stock Quantity</label>
          <input className={inputCls} type="number" min="0" value={form.stock} onChange={(e) => setField("stock", e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Badge <span className="text-muted-foreground/50 normal-case tracking-normal">optional</span></label>
          <input className={inputCls} value={form.badge} onChange={(e) => setField("badge", e.target.value)} placeholder="NEW / FLAGSHIP / LIMITED" />
        </div>
      </div>

      <ProductImageField
        imageUrl={form.imageUrl}
        slug={form.slug}
        onChange={(url) => setField("imageUrl", url)}
      />

      <div>
        <label className={labelCls}>Short Description</label>
        <input className={inputCls} value={form.shortDescription} onChange={(e) => setField("shortDescription", e.target.value)} placeholder="One-line product summary" />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground">Full Description</label>
          <button
            type="button"
            disabled={genDescLoading || !form.name}
            onClick={handleGenerateDesc}
            className="flex items-center gap-1.5 px-2.5 py-1 border border-primary/40 text-primary font-mono text-[10px] uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-40"
          >
            {genDescLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
            {genDescLoading ? "Generating…" : "✦ Generate Desc"}
          </button>
        </div>
        <textarea
          className={`${inputCls} resize-none`}
          rows={4}
          value={form.description}
          onChange={(e) => setField("description", e.target.value)}
          placeholder="Detailed product description... or click ✦ Generate Desc to auto-write from specs."
        />
      </div>

      {/* Specs editor */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className={labelCls + " mb-0"}>Technical Specifications</label>
          <button type="button" onClick={addSpec} className="flex items-center gap-1 font-mono text-xs text-primary hover:underline">
            <Plus className="w-3 h-3" /> Add spec
          </button>
        </div>
        <div className="space-y-2">
          {form.specs.map((spec, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={`${inputCls} flex-1`} value={spec.name} onChange={(e) => setSpec(i, "name", e.target.value)} placeholder="Spec name (e.g. VRAM)" />
              <input className={`${inputCls} flex-1`} value={spec.value} onChange={(e) => setSpec(i, "value", e.target.value)} placeholder="Value (e.g. 24 GB)" />
              <button type="button" onClick={() => removeSpec(i)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Performance Notes editor */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className={labelCls + " mb-0 flex items-center gap-1.5"}>
            <TrendingUp className="w-3.5 h-3.5 text-primary" /> Performance Impact Notes
          </label>
          <button type="button" onClick={addNote} className="flex items-center gap-1 font-mono text-xs text-primary hover:underline">
            <Plus className="w-3 h-3" /> Add note
          </button>
        </div>
        {form.performanceNotes.length === 0 && (
          <p className="font-mono text-xs text-muted-foreground">No notes yet. Add benchmark results and impact metrics here.</p>
        )}
        <div className="space-y-2">
          {form.performanceNotes.map((note, i) => (
            <div key={i} className="flex items-center gap-2">
              <input className={`${inputCls} flex-1`} value={note.label} onChange={(e) => setNote(i, "label", e.target.value)} placeholder="Label (e.g. 4K Gaming FPS Boost)" />
              <input className={`${inputCls} flex-1`} value={note.value} onChange={(e) => setNote(i, "value", e.target.value)} placeholder="Value (e.g. +40% over RTX 4090)" />
              <button type="button" onClick={() => removeNote(i)} className="p-2 text-muted-foreground hover:text-destructive transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? "Processing..." : initial?.slug ? "Update Listing" : "Commit Listing"}
        </button>
        <button type="button" onClick={onCancel} className="px-5 py-3 border border-border font-mono text-sm text-muted-foreground hover:text-foreground rounded-sm transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
}

function PriceModal({ product, onClose, onSave }: { product: Product; onClose: () => void; onSave: (id: number, base: number, sale: number | null) => void }) {
  const [base, setBase] = useState(String(product.basePrice));
  const [sale, setSale] = useState(product.salePrice !== null ? String(product.salePrice) : "");
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    const baseVal = parseFloat(base);
    const saleVal = sale ? parseFloat(sale) : null;
    if (isNaN(baseVal) || baseVal <= 0) { setSaving(false); return; }
    onSave(product.id, baseVal, saleVal);
    onClose();
    setSaving(false);
  };

  const inputCls = "w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary transition-colors";

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-background/[0.85] backdrop-blur-xl"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ y: -16, scale: 0.97 }} animate={{ y: 0, scale: 1 }}
        className="w-full max-w-sm bg-card border border-border rounded-sm p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-heading font-bold uppercase">Edit Price</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
        <p className="font-mono text-xs text-muted-foreground mb-4 line-clamp-1">{product.name}</p>
        <div className="space-y-4">
          <div>
            <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Base Price ($)</label>
            <input className={inputCls} type="number" step="0.01" min="0" value={base} onChange={(e) => setBase(e.target.value)} />
          </div>
          <div>
            <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Sale Price ($) — leave empty to remove</label>
            <input className={inputCls} type="number" step="0.01" min="0" value={sale} onChange={(e) => setSale(e.target.value)} placeholder="No discount" />
          </div>
          {sale && parseFloat(base) > 0 && (
            <p className="font-mono text-xs text-primary">
              Discount: -{Math.round((1 - parseFloat(sale) / parseFloat(base)) * 100)}%
            </p>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving..." : "Update Price"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { user } = useUserStore();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { lastUpdated, syncStatus, forceUpdate } = useLocalizationStore();

  const [tab, setTab] = useState<"overview" | "products" | "branches" | "codes" | "stock" | "categories" | "contact" | "benefits" | "slang" | "bundles" | "compat" | "cod" | "logistics" | "nexus" | "transmissions" | "hub" | "home-editor">("overview");

  // Tactical Nav Scroll — Kinetic Ultra Engine V21.2
  const navRef         = useRef<HTMLDivElement>(null);
  const tabElsRef      = useRef<Map<string, HTMLButtonElement>>(new Map());
  const isDragging     = useRef(false);
  const dragStartX     = useRef(0);
  const dragScrollLeft = useRef(0);
  const targetScroll   = useRef(0);   /* lerp target */
  const kineticRaf     = useRef(0);   /* running RAF id */
  const [navEdge, setNavEdge] = useState({ left: false, right: true });

  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [view, setView] = useState<"list" | "add" | "edit">("list");
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [priceModal, setPriceModal] = useState<Product | null>(null);
  /* V20 spices */
  const [selectedIds, setSelectedIds]         = useState<Set<number>>(new Set());
  const [inlineEditId, setInlineEditId]       = useState<number | null>(null);
  const [inlineEditPrice, setInlineEditPrice] = useState("");
  const [undoSnapshot, setUndoSnapshot]       = useState<Product[] | null>(null);
  const [formKey, setFormKey]                 = useState(0);

  // Factory reset
  const [factoryResetConfirm, setFactoryResetConfirm] = useState(false);
  // Local tickets
  const [localTickets, setLocalTickets] = useState<Array<{id:string;name:string;email:string;reason:string;message:string;createdAt:string}>>([]);
  const [expandedTicket, setExpandedTicket] = useState<string|null>(null);

  // Branches state
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchForm, setBranchForm] = useState({ name: "", location: "", contact: "" });
  const [editBranch, setEditBranch] = useState<Branch | null>(null);
  const [branchSaving, setBranchSaving] = useState(false);
  const [confirmDeleteBranch, setConfirmDeleteBranch] = useState<string | null>(null);

  // Access codes state
  const [codes, setCodes] = useState<AccessCode[]>([]);
  const [codeForm, setCodeForm] = useState({ type: "manager", branchId: "", label: "" });
  const [codeSaving, setCodeSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Branch stock state
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [branchProducts, setBranchProducts] = useState<Array<Product & { branchData: { available: boolean; stock: number | null; discount: string | null; featured: boolean; notes: string } | null }>>([]);
  const [branchStockLoading, setBranchStockLoading] = useState(false);
  const [savingCell, setSavingCell] = useState<string | null>(null);

  // Categories state
  const [categories, setCategories] = useState<Category[]>([]);
  const [catForm, setCatForm] = useState({ name: "", slug: "", description: "" });
  const [editCat, setEditCat] = useState<Category | null>(null);
  const [catSaving, setCatSaving] = useState(false);
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<number | null>(null);
  const [catAutoSlug, setCatAutoSlug] = useState(true);

  // Contact page content editor state
  const [contactContent, setContactContent] = useState<ContactContent>(loadContactContent);

  // Contact settings state
  const [contactForm, setContactForm] = useState({
    email: "", emailSub: "", phone: "", phoneSub: "", address: "", addressSub: "",
    smtpHost: "", smtpPort: "587", smtpUser: "", smtpPass: "", smtpFrom: "", directLineEmail: "",
  });
  const [contactLoading, setContactLoading] = useState(false);
  const [contactSaving, setContactSaving] = useState(false);
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [contactMessages, setContactMessages] = useState<Array<{
    id: number; name: string; email: string; reason: string; message: string; createdAt: string;
  }>>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [expandedMessage, setExpandedMessage] = useState<number | null>(null);

  // Customer benefits state
  const [benefitsLoading, setBenefitsLoading] = useState(false);
  const [benefitsSaving, setBenefitsSaving] = useState(false);
  const [benefitsForm, setBenefitsForm] = useState({
    tierBenefitsVisible: true,
    bronzeDiscount: 0,
    silverDiscount: 3,
    goldDiscount: 7,
    platinumDiscount: 15,
    bronzeNext: 500,
    silverNext: 2000,
    goldNext: 10000,
  });

  // Slang tab state
  interface SlangTerm { id: number; term: string; mapsTo: string; active: boolean; }
  const [slangTerms, setSlangTerms] = useState<SlangTerm[]>([]);
  const [slangLoading, setSlangLoading] = useState(false);
  const [slangForm, setSlangForm] = useState({ term: "", mapsTo: "" });
  const [slangSaving, setSlangSaving] = useState(false);

  // Bundles tab state
  interface BundleItem { productId: number; quantity: number; }
  interface Bundle { id: number; slug: string; name: string; description: string; active: boolean; discountPct: number; badgeText: string; imageUrl: string; items: BundleItem[]; }
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const [bundlesLoading, setBundlesLoading] = useState(false);
  const [bundleForm, setBundleForm] = useState({ slug: "", name: "", description: "", discountPct: "0", badgeText: "", imageUrl: "", items: [{ productId: "", quantity: "1" }] });
  const [bundleFormMode, setBundleFormMode] = useState<"none" | "add">("none");
  const [bundleSaving, setBundleSaving] = useState(false);

  // Compat Games tab state
  interface CompatGame { id: number; slug: string; name: string; categorySlug: string; specField: string; minSpec: string; recSpec: string; imageUrl: string; active: boolean; }
  const [compatGames, setCompatGames] = useState<CompatGame[]>([]);
  const [compatLoading, setCompatLoading] = useState(false);
  const [compatForm, setCompatForm] = useState({ slug: "", name: "", categorySlug: "gpus", specField: "", minSpec: "", recSpec: "", imageUrl: "" });
  const [compatFormMode, setCompatFormMode] = useState<"none" | "add">("none");
  const [compatSaving, setCompatSaving] = useState(false);

  // CoD Escrow tab state
  const [codSettings, setCodSettings] = useState({ enabled: false, highValueThreshold: 2000, commitmentFeePct: 10 });
  const [codLoading, setCodLoading] = useState(false);
  const [codSaving, setCodSaving] = useState(false);

  // Resource Logistics tab state
  const [logistics, setLogistics] = useState<LogisticsConfig>(loadLogistics);
  const [logisticsSaving, setLogisticsSaving] = useState(false);
  const [logisticsError, setLogisticsError] = useState("");
  const [logisticsPulseKey, setLogisticsPulseKey] = useState(0);
  useEffect(() => { setLogisticsPulseKey(k => k + 1); }, [logistics]);

  // NEXUS DATA ROUTING tab state
  const [nexusCfg, setNexusCfg] = useState<NexusConfig>(() => loadNexusConfig());
  const [nexusShowToken, setNexusShowToken] = useState(false);
  const [nexusPinging, setNexusPinging] = useState(false);
  const [nexusPingResult, setNexusPingResult] = useState<{ ok: boolean; ms: number | null } | null>(null);
  const { pingHistory, addPing, setStatus: setNexusStatus } = useNexusStore();
  // Intelligent import state
  const { importFromUrl, importFromFile, status: importStatus, lastResult: importResult } = useNexusImport();
  const [showAddSrc, setShowAddSrc] = useState(false);
  const [srcDraft, setSrcDraft] = useState<{ label: string; type: DataType; url: string; authToken: string }>({ label: "", type: "auto", url: "", authToken: "" });
  const [srcImportingId, setSrcImportingId] = useState<string | null>(null);
  const [fileImportType, setFileImportType] = useState<DataType>("auto");
  const nexusFileRef = useRef<HTMLInputElement>(null);

  // ── Intelligence Hub / AI Vault state ──────────────────────────────────────
  const VAULT_KEY = "axiom_ai_vault";

  type VaultKeys = {
    openai: string;
    gemini: string;
    groq: string;
    ollamaUrl: string;
  };

  const VAULT_PROVIDERS: Array<{
    id: keyof VaultKeys;
    label: string;
    subtitle: string;
    placeholder: string;
    icon: React.ElementType;
    isUrl?: boolean;
  }> = [
    { id: "openai",    label: "OpenAI",         subtitle: "GPT-4o",        placeholder: "sk-...",                     icon: BrainCircuit },
    { id: "gemini",    label: "Google Gemini",  subtitle: "1.5 Flash",     placeholder: "AIza...",                    icon: FlaskConical },
    { id: "groq",      label: "Groq",           subtitle: "Llama 3",       placeholder: "gsk_...",                    icon: KeyRound },
    { id: "ollamaUrl", label: "Ollama",         subtitle: "Node URL",      placeholder: "http://localhost:11434",     icon: Globe, isUrl: true },
  ];

  function vaultEncode(raw: VaultKeys): string {
    return btoa(JSON.stringify(raw));
  }

  function vaultDecode(encoded: string): VaultKeys {
    try { return JSON.parse(atob(encoded)); }
    catch { return { openai: "", gemini: "", groq: "", ollamaUrl: "" }; }
  }

  function loadVault(useEncoding: boolean): VaultKeys {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (!raw) return { openai: "", gemini: "", groq: "", ollamaUrl: "" };
      if (useEncoding) return vaultDecode(raw);
      return JSON.parse(raw) as VaultKeys;
    } catch { return { openai: "", gemini: "", groq: "", ollamaUrl: "" }; }
  }

  const [vaultEncrypt, setVaultEncrypt] = useState<boolean>(() => {
    const stored = localStorage.getItem(VAULT_KEY);
    if (!stored) return false;
    try { JSON.parse(stored); return false; } catch { return true; }
  });

  const [vaultKeys, setVaultKeys] = useState<VaultKeys>(() => loadVault(
    (() => { const s = localStorage.getItem(VAULT_KEY); if (!s) return false; try { JSON.parse(s); return false; } catch { return true; } })()
  ));
  const [vaultShowMap, setVaultShowMap] = useState<Record<keyof VaultKeys, boolean>>({
    openai: false, gemini: false, groq: false, ollamaUrl: false,
  });
  const [vaultSaving, setVaultSaving] = useState(false);
  const [vaultSavedAt, setVaultSavedAt] = useState<string | null>(() => {
    return localStorage.getItem("axiom_ai_vault_ts") || null;
  });

  const handleVaultSave = () => {
    setVaultSaving(true);
    try {
      const payload = vaultEncrypt ? vaultEncode(vaultKeys) : JSON.stringify(vaultKeys);
      localStorage.setItem(VAULT_KEY, payload);
      const ts = new Date().toLocaleString();
      localStorage.setItem("axiom_ai_vault_ts", ts);
      setVaultSavedAt(ts);
      toast({ title: "SECURE UPLINK ESTABLISHED", description: `Keys persisted${vaultEncrypt ? " with Base64 obfuscation" : " in plaintext"}.`, className: "bg-card border-primary" });
    } catch {
      toast({ title: "VAULT ERROR", description: "Could not persist keys.", variant: "destructive" });
    } finally {
      setTimeout(() => setVaultSaving(false), 600);
    }
  };

  const handleVaultClear = () => {
    setVaultKeys({ openai: "", gemini: "", groq: "", ollamaUrl: "" });
    localStorage.removeItem(VAULT_KEY);
    localStorage.removeItem("axiom_ai_vault_ts");
    setVaultSavedAt(null);
    toast({ title: "VAULT PURGED", description: "All keys erased from local storage.", className: "bg-card border-destructive" });
  };

  // ── Switchboard state (Phase 2) ────────────────────────────────────────────
  const [switchboard, setSwitchboard] = useState<SwitchboardConfig>(() => readSwitchboard());

  const handleSwitchboardChange = (patch: Partial<SwitchboardConfig>) => {
    const next = { ...switchboard, ...patch };
    setSwitchboard(next);
    writeSwitchboard(next);
  };

  const handleTaskRouteChange = (task: TaskId, provider: ProviderId | "default") => {
    const next: SwitchboardConfig = {
      ...switchboard,
      taskRouting: { ...switchboard.taskRouting, [task]: provider },
    };
    setSwitchboard(next);
    writeSwitchboard(next);
  };

  // ── Ping state (Phase 2) ───────────────────────────────────────────────────
  type PingId = keyof typeof vaultKeys;
  const [pingResults, setPingResults] = useState<Partial<Record<PingId, PingResult>>>({});
  const [pinging, setPinging] = useState<Partial<Record<PingId, boolean>>>({});

  const handlePing = async (provId: PingId) => {
    const provMap: Record<PingId, ProviderId> = {
      openai: "openai", gemini: "gemini", groq: "groq", ollamaUrl: "ollama",
    };
    setPinging((p) => ({ ...p, [provId]: true }));
    const result = await pingProvider(provMap[provId], vaultKeys);
    setPingResults((r) => ({ ...r, [provId]: result }));
    setPinging((p) => ({ ...p, [provId]: false }));
  };

  // ── Sentiment state (Phase 3) ──────────────────────────────────────────────
  const SENT_KEY = "axiom_review_sentiments";
  const [sentiments, setSentiments] = useState<Record<string, SentimentResult | "pending">>(() => {
    try { return JSON.parse(localStorage.getItem(SENT_KEY) || "{}"); } catch { return {}; }
  });
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [scanningAll, setScanningAll] = useState(false);

  const persistSentiments = (next: Record<string, SentimentResult | "pending">) => {
    setSentiments(next);
    try { localStorage.setItem(SENT_KEY, JSON.stringify(next)); } catch {}
  };

  const handleScanSentiment = async (review: { id: string; name: string; rating: number; comment: string }) => {
    const vault = readVault();
    if (!vault.openai && !vault.gemini && !vault.groq && !vault.ollamaUrl) {
      toast({ title: "NO AI KEYS", description: "Add a provider key in the Intelligence Hub first.", variant: "destructive" });
      return;
    }
    setScanningId(review.id);
    persistSentiments({ ...sentiments, [review.id]: "pending" });
    try {
      const result = await analyzeReviewSentiment(review, (from, to) => {
        toast({
          title: "[!] PRIMARY LINK DOWN: SWITCHING TO SECONDARY UPLINK",
          description: `${from.toUpperCase()} → ${to.toUpperCase()}`,
          className: "bg-card border-amber-400/40",
        });
      });
      persistSentiments({ ...sentiments, [review.id]: result.data });
    } catch (err: any) {
      const fallback = sentiments;
      const next = { ...fallback };
      delete next[review.id];
      persistSentiments(next);
      toast({ title: "SCAN FAILED", description: err.message, variant: "destructive" });
    } finally {
      setScanningId(null);
    }
  };

  const handleScanAllSentiments = async (
    reviews: Array<{ id: string; name: string; rating: number; comment: string }>
  ) => {
    const vault = readVault();
    if (!vault.openai && !vault.gemini && !vault.groq && !vault.ollamaUrl) {
      toast({ title: "NO AI KEYS", description: "Configure a provider in the Intelligence Hub first.", variant: "destructive" });
      return;
    }
    setScanningAll(true);
    let current = { ...sentiments };
    for (const review of reviews) {
      if (current[review.id] && current[review.id] !== "pending") continue;
      try {
        const result = await analyzeReviewSentiment(review, (from, to) => {
          toast({ title: "[!] PRIMARY LINK DOWN: SWITCHING TO SECONDARY UPLINK", description: `${from.toUpperCase()} → ${to.toUpperCase()}`, className: "bg-card border-amber-400/40" });
        });
        current = { ...current, [review.id]: result.data };
        persistSentiments(current);
      } catch {
        // skip individual failures in bulk scan
      }
    }
    setScanningAll(false);
    toast({ title: "SENTIMENT SCAN COMPLETE", description: `${Object.keys(current).length} transmissions analyzed.`, className: "bg-card border-primary" });
  };

  // Sales data state
  const [salesData, setSalesData] = useState<{
    daily: Array<{ date: string; orders: number; revenue: number }>;
    monthly: Array<{ month: string; orders: number; revenue: number }>;
  }>({ daily: [], monthly: [] });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const cached = loadInventory();
      const titan = readTitanCore() as unknown as Product[];

      if (cached.length === 0) {
        /* First boot — seed axiom_inventory from full TITAN catalog */
        saveInventory(titan);
        setProducts(titan);
      } else if (cached.length < titan.length) {
        /* Migration — inventory was previously seeded from products.json only.
           Merge: existing edits take priority; TITAN items not in inventory are appended. */
        const existingIds = new Set(cached.map(p => p.id));
        const merged = [...cached, ...titan.filter(p => !existingIds.has(p.id))];
        saveInventory(merged);
        setProducts(merged);
      } else {
        setProducts(cached);
      }
    } catch {
      toast({ title: "BOOT ERROR", description: "Could not seed inventory.", variant: "destructive" });
    }
    setLoading(false);
  }, [toast]);

  const fetchBranches = useCallback(() => {
    setBranches(loadBranches());
  }, []);

  const fetchCodes = useCallback(() => {
    setCodes(loadCodes());
  }, []);

  const fetchBranchProducts = useCallback(async (branchId: string) => {
    if (!branchId) return;
    setBranchStockLoading(true);
    try {
      const res = await fetch(`${API}/branches/${branchId}/products`, { credentials: "include" });
      if (res.ok) setBranchProducts(await res.json());
    } catch {}
    setBranchStockLoading(false);
  }, []);

  const handleBranchProductField = async (productId: number, field: string, value: boolean | string | number | null) => {
    if (!selectedBranchId) return;
    const cellKey = `${productId}-${field}`;
    setSavingCell(cellKey);
    setBranchProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, branchData: { available: true, stock: null, discount: null, featured: false, notes: "", ...p.branchData, [field]: value } }
          : p
      )
    );
    try {
      const product = branchProducts.find((p) => p.id === productId);
      const current = product?.branchData || { available: true, stock: null, discount: null, featured: false, notes: "" };
      await fetch(`${API}/branches/${selectedBranchId}/products/${productId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...current, [field]: value }),
      });
    } catch {}
    setSavingCell(null);
  };

  const fetchSalesData = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/sales`, { credentials: "include" });
      if (res.ok) setSalesData(await res.json());
    } catch {}
  }, []);

  const fetchCategories = useCallback(() => {
    setCategories(loadCategoriesFromLS());
  }, []);

  useEffect(() => {
    if (!user) { navigate("/account"); return; }
    if (!isOwner(user)) { navigate("/"); return; }
    fetchProducts();
    fetchBranches();
    fetchCodes();
    fetchSalesData();
    fetchCategories();
  }, [user, navigate, fetchProducts, fetchBranches, fetchCodes, fetchSalesData, fetchCategories]);
  // Note: fetchProducts now uses only localStorage + public assets — no backend needed.

  useEffect(() => {
    if (branches.length > 0 && !selectedBranchId) {
      setSelectedBranchId(String(branches[0].id));
    }
  }, [branches, selectedBranchId]);

  useEffect(() => {
    if (tab === "stock" && selectedBranchId) fetchBranchProducts(selectedBranchId);
  }, [tab, selectedBranchId, fetchBranchProducts]);

  const fetchContactSettings = useCallback(() => {
    setContactLoading(true);
    try {
      const data = loadSettings();
      setContactForm({
        email:           data.email           || "",
        emailSub:        data.emailSub        || "",
        phone:           data.phone           || "",
        phoneSub:        data.phoneSub        || "",
        address:         data.address         || "",
        addressSub:      data.addressSub      || "",
        smtpHost:        data.smtpHost        || "",
        smtpPort:        data.smtpPort        || "587",
        smtpUser:        data.smtpUser        || "",
        smtpPass:        data.smtpPass        || "",
        smtpFrom:        data.smtpFrom        || "",
        directLineEmail: data.directLineEmail || "",
      });
    } finally {
      setContactLoading(false);
    }
  }, []);

  const fetchContactMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const res = await fetch(`${API}/contact-messages`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setContactMessages(data.messages || []);
      }
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "contact") {
      fetchContactSettings();
      fetchContactMessages();
      try {
        const raw = localStorage.getItem("axiom_support_tickets");
        setLocalTickets(raw ? JSON.parse(raw) : []);
      } catch { setLocalTickets([]); }
    }
  }, [tab, fetchContactSettings, fetchContactMessages]);

  const fetchBenefits = useCallback(() => {
    try {
      const saved = localStorage.getItem(LS_BENEFITS);
      if (saved) {
        const data = JSON.parse(saved);
        setBenefitsForm({
          tierBenefitsVisible: data.tierBenefitsVisible ?? true,
          bronzeDiscount:   data.bronzeDiscount   ?? 0,
          silverDiscount:   data.silverDiscount   ?? 3,
          goldDiscount:     data.goldDiscount     ?? 7,
          platinumDiscount: data.platinumDiscount ?? 15,
          bronzeNext:       data.bronzeNext       ?? 500,
          silverNext:       data.silverNext       ?? 2000,
          goldNext:         data.goldNext         ?? 10000,
        });
      }
    } catch {}
  }, []);

  const handleBenefitsSave = () => {
    setBenefitsSaving(true);
    try {
      localStorage.setItem(LS_BENEFITS, JSON.stringify(benefitsForm));
      toast({ title: "Customer benefits saved", description: "Changes are now live for all users." });
    } catch {
      toast({ title: "Error", description: "Failed to save", variant: "destructive" });
    } finally {
      setBenefitsSaving(false);
    }
  };

  useEffect(() => {
    if (tab === "benefits") fetchBenefits();
    if (tab === "slang") {
      setSlangLoading(true);
      fetch(`${API}/search/slang`).then(r => r.ok ? r.json() : []).then(setSlangTerms).catch(() => {}).finally(() => setSlangLoading(false));
    }
    if (tab === "bundles") {
      try { setBundles(JSON.parse(localStorage.getItem(LS_BUNDLES) || "[]")); } catch { setBundles([]); }
    }
    if (tab === "compat") {
      try { setCompatGames(JSON.parse(localStorage.getItem(LS_COMPAT) || "[]")); } catch { setCompatGames([]); }
    }
    if (tab === "cod") {
      try {
        const saved = localStorage.getItem(LS_COD);
        if (saved) setCodSettings(JSON.parse(saved));
      } catch {}
    }
  }, [tab, fetchBenefits]);

  /* ── Tactical Nav V21: auto-center active tab ── */
  useEffect(() => {
    const el = tabElsRef.current.get(tab);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [tab]);

  /* ── Kinetic Ultra Engine V21.2 — lerp glide + wheel damping + edge sync ── */
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    /* Sync target with current position on mount */
    targetScroll.current = nav.scrollLeft;

    /* Edge-fade state updater */
    const updateEdge = () => {
      const atStart = nav.scrollLeft <= 4;
      const atEnd   = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4;
      setNavEdge({ left: !atStart, right: !atEnd });
    };
    updateEdge();

    /* Lerp glide loop — runs until target is reached */
    const LERP = 0.1;           /* smoothing factor (0 = no movement, 1 = instant) */
    const STOP_THRESHOLD = 0.4; /* px/frame below which we snap and stop */
    const glide = () => {
      const diff = targetScroll.current - nav.scrollLeft;
      if (Math.abs(diff) < STOP_THRESHOLD) {
        nav.scrollLeft = targetScroll.current;
        updateEdge();
        return; /* stop the loop — no next RAF */
      }
      nav.scrollLeft += diff * LERP;
      updateEdge();
      kineticRaf.current = requestAnimationFrame(glide);
    };

    const startGlide = () => {
      cancelAnimationFrame(kineticRaf.current);
      kineticRaf.current = requestAnimationFrame(glide);
    };

    /* Smooth-damped wheel: accumulate into target, let glide handle the rest */
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const maxScroll = nav.scrollWidth - nav.clientWidth;
      targetScroll.current = Math.max(0, Math.min(maxScroll, targetScroll.current + delta * 1.2));
      startGlide();
    };

    nav.addEventListener("scroll",  updateEdge, { passive: true });
    nav.addEventListener("wheel",   onWheel,    { passive: false });
    window.addEventListener("resize", updateEdge);

    /* Expose startGlide so the drag handler can call it */
    (navRef as React.MutableRefObject<HTMLDivElement & { _startGlide?: () => void }>).current._startGlide = startGlide;

    return () => {
      cancelAnimationFrame(kineticRaf.current);
      nav.removeEventListener("scroll",  updateEdge);
      nav.removeEventListener("wheel",   onWheel);
      window.removeEventListener("resize", updateEdge);
    };
  }, []);

  const handleSlangAdd = async () => {
    if (!slangForm.term.trim() || !slangForm.mapsTo.trim()) return;
    setSlangSaving(true);
    try {
      const res = await fetch(`${API}/search/slang`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(slangForm),
      });
      if (res.ok) {
        const d = await res.json();
        setSlangTerms(t => [d, ...t]);
        setSlangForm({ term: "", mapsTo: "" });
        toast({ title: "Slang term added" });
      }
    } finally { setSlangSaving(false); }
  };

  const handleSlangDelete = async (id: number) => {
    await fetch(`${API}/search/slang/${id}`, { method: "DELETE", credentials: "include" });
    setSlangTerms(t => t.filter(s => s.id !== id));
    toast({ title: "Slang term removed" });
  };

  const saveBundlesLS = (list: Bundle[]) => localStorage.setItem(LS_BUNDLES, JSON.stringify(list));

  const handleBundleAdd = () => {
    setBundleSaving(true);
    try {
      const newBundle: Bundle = {
        id: Date.now(),
        slug: bundleForm.slug || `bundle-${Date.now()}`,
        name: bundleForm.name,
        description: bundleForm.description,
        discountPct: parseFloat(bundleForm.discountPct) || 0,
        badgeText: bundleForm.badgeText,
        imageUrl: bundleForm.imageUrl,
        items: bundleForm.items.filter(i => i.productId).map(i => ({ productId: parseInt(i.productId), quantity: parseInt(i.quantity) || 1 })),
        active: true,
      };
      setBundles(bs => {
        const updated = [newBundle, ...bs];
        saveBundlesLS(updated);
        return updated;
      });
      setBundleForm({ slug: "", name: "", description: "", discountPct: "0", badgeText: "", imageUrl: "", items: [{ productId: "", quantity: "1" }] });
      setBundleFormMode("none");
      toast({ title: "Bundle created" });
    } finally { setBundleSaving(false); }
  };

  const handleBundleToggle = (bundle: Bundle) => {
    setBundles(bs => {
      const updated = bs.map(b => b.id === bundle.id ? { ...b, active: !b.active } : b);
      saveBundlesLS(updated);
      return updated;
    });
  };

  const handleBundleDelete = (id: number) => {
    setBundles(bs => {
      const updated = bs.filter(b => b.id !== id);
      saveBundlesLS(updated);
      return updated;
    });
    toast({ title: "Bundle deleted" });
  };

  const saveCompatLS = (list: CompatGame[]) => localStorage.setItem(LS_COMPAT, JSON.stringify(list));

  const handleCompatAdd = () => {
    setCompatSaving(true);
    try {
      const newGame: CompatGame = {
        id: Date.now(),
        ...compatForm,
        active: true,
      };
      setCompatGames(gs => {
        const updated = [newGame, ...gs];
        saveCompatLS(updated);
        return updated;
      });
      setCompatForm({ slug: "", name: "", categorySlug: "gpus", specField: "", minSpec: "", recSpec: "", imageUrl: "" });
      setCompatFormMode("none");
      toast({ title: "Compatibility game added" });
    } finally { setCompatSaving(false); }
  };

  const handleCompatToggle = (game: CompatGame) => {
    setCompatGames(gs => {
      const updated = gs.map(g => g.id === game.id ? { ...g, active: !g.active } : g);
      saveCompatLS(updated);
      return updated;
    });
  };

  const handleCompatDelete = (id: number) => {
    setCompatGames(gs => {
      const updated = gs.filter(g => g.id !== id);
      saveCompatLS(updated);
      return updated;
    });
    toast({ title: "Game removed" });
  };

  const handleCodSave = async () => {
    setCodSaving(true);
    try {
      localStorage.setItem(LS_COD, JSON.stringify(codSettings));
      toast({ title: "CoD Escrow settings saved" });
    } finally { setCodSaving(false); }
  };

  const handleLogisticsSave = async () => {
    setLogisticsError("");
    if (logistics.taxEnabled && logistics.taxType === "percent" && logistics.taxRate >= 100) {
      setLogisticsError("[!] UNREASONABLE RESOURCE ALLOCATION DETECTED");
      return;
    }
    setLogisticsSaving(true);
    try {
      saveLogisticsLS(logistics);
      /* Audit log — append to axiom_audit_log */
      try {
        const LS_AUDIT = "axiom_audit_log";
        const raw = localStorage.getItem(LS_AUDIT);
        const log: object[] = raw ? JSON.parse(raw) : [];
        log.unshift({ timestamp: new Date().toISOString(), actor: "admin", action: "logistics_config_saved", snapshot: logistics });
        localStorage.setItem(LS_AUDIT, JSON.stringify(log.slice(0, 500)));
      } catch {}
      toast({ title: "Logistics config saved", description: "Delivery parameters persisted to local store.", className: "bg-card border-primary" });
    } finally { setLogisticsSaving(false); }
  };

  const handleContactSave = () => {
    setContactSaving(true);
    try {
      saveSettings(contactForm as unknown as Record<string, string>);
      toast({ title: "TRANSMISSION UPDATED", description: "System configuration saved to local core." });
    } catch {
      toast({ title: "WRITE ERROR", description: "Failed to save settings to local storage.", variant: "destructive" });
    } finally {
      setContactSaving(false);
    }
  };

  /* V20 undo helper — reverts to snapshot saved before last write */
  const commitUndo = useCallback((snapshot: Product[]) => {
    saveInventory(snapshot);
    setProducts(snapshot);
    setUndoSnapshot(null);
    toast({ title: "UNDO COMPLETE", description: "Previous state restored to local core.", className: "bg-card border-primary" });
  }, [toast]);

  const handleCreate = (data: FormData) => {
    setSaving(true);
    try {
      const basePrice = parseFloat(data.basePrice);
      const stock = parseInt(data.stock);
      if (isNaN(basePrice) || basePrice <= 0) {
        toast({ title: "VALIDATION ERROR", description: "Base price must be a positive number.", variant: "destructive" });
        return;
      }
      if (isNaN(stock) || stock < 0) {
        toast({ title: "VALIDATION ERROR", description: "Stock must be a non-negative integer.", variant: "destructive" });
        return;
      }
      const all = loadInventory();
      const duplicate = all.some((p) => p.name.toLowerCase() === data.name.toLowerCase());
      if (duplicate) {
        toast({ title: "CONFLICT", description: "A product with this name already exists.", variant: "destructive" });
        return;
      }
      const newProduct: Product = {
        id: Date.now(),
        name: data.name,
        slug: data.slug,
        category: data.category,
        categorySlug: data.categorySlug,
        shortDescription: data.shortDescription,
        description: data.description,
        basePrice,
        salePrice: data.salePrice ? parseFloat(data.salePrice) : null,
        stock,
        sku: data.sku,
        imageUrl: data.imageUrl,
        badge: data.badge || null,
        specs: data.specs,
        variants: [],
        tags: [],
      };
      const updated = [newProduct, ...all];
      saveInventory(updated);
      setProducts(updated);
      appendAuditLog(user?.username ?? "OPERATOR", `created listing "${newProduct.name}"`);
      /* S1 — Uplink toast */
      setUndoSnapshot(all);
      const timer = setTimeout(() => setUndoSnapshot(null), 5000);
      toast({
        title: `[!] UPLINK SUCCESSFUL: ${newProduct.name} RE-INDEXED`,
        description: deriveStockStatus(stock),
        className: "bg-card border-green-500 text-foreground font-mono",
        action: (
          <ToastAction altText="Undo" onClick={() => { clearTimeout(timer); commitUndo(all); }}>
            UNDO
          </ToastAction>
        ),
      });
      setView("list");
    } finally { setSaving(false); }
  };

  const handleUpdate = (data: FormData) => {
    if (!editProduct) return;
    setSaving(true);
    try {
      const basePrice = parseFloat(data.basePrice);
      const stock = parseInt(data.stock);
      if (isNaN(basePrice) || basePrice <= 0) {
        toast({ title: "VALIDATION ERROR", description: "Base price must be a positive number.", variant: "destructive" });
        return;
      }
      if (isNaN(stock) || stock < 0) {
        toast({ title: "VALIDATION ERROR", description: "Stock must be a non-negative integer.", variant: "destructive" });
        return;
      }
      const all = loadInventory();
      const duplicate = all.some((p) => p.name.toLowerCase() === data.name.toLowerCase() && p.id !== editProduct.id);
      if (duplicate) {
        toast({ title: "CONFLICT", description: "Another product already uses this name.", variant: "destructive" });
        return;
      }
      /* Module 2 — Immutable Update Protocol */
      const updatedProduct: Product = {
        ...editProduct,
        name:             data.name,
        slug:             data.slug,
        sku:              data.sku,
        category:         data.category,
        categorySlug:     data.categorySlug,
        shortDescription: data.shortDescription,
        description:      data.description,
        basePrice,
        salePrice:  data.salePrice ? parseFloat(data.salePrice) : null,
        stock,
        imageUrl:   data.imageUrl,
        badge:      data.badge || null,
        specs:      data.specs,
        performanceNotes: (data as any).performanceNotes || [],
      };
      const updated = all.map((p) => p.id === editProduct.id ? updatedProduct : p);
      saveInventory(updated);
      setProducts(updated);
      appendAuditLog(user?.username ?? "OPERATOR", `modified listing "${data.name}"`);
      /* S1 + S6 — toast with undo */
      setUndoSnapshot(all);
      const timer = setTimeout(() => setUndoSnapshot(null), 5000);
      toast({
        title: `[!] UPLINK SUCCESSFUL: ${data.name} RE-INDEXED`,
        description: `Persisted to local core · ${deriveStockStatus(stock)}`,
        className: "bg-card border-green-500 text-foreground font-mono",
        action: (
          <ToastAction altText="Undo" onClick={() => { clearTimeout(timer); commitUndo(all); }}>
            UNDO
          </ToastAction>
        ),
      });
      setView("list");
      setEditProduct(null);
    } finally { setSaving(false); }
  };

  const handleDelete = (id: number) => {
    const snapshot = loadInventory();
    const updated = snapshot.filter((p) => p.id !== id);
    const deleted = snapshot.find((p) => p.id === id);
    saveInventory(updated);
    setProducts(updated);
    setSelectedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    appendAuditLog(user?.username ?? "OPERATOR", `purged listing "${deleted?.name ?? id}"`);
    toast({ title: "LISTING PURGED", description: deleted?.name });
    setConfirmDelete(null);
  };

  const handlePriceUpdate = (id: number, base: number, sale: number | null) => {
    const updated = loadInventory().map((p) => p.id === id ? { ...p, basePrice: base, salePrice: sale } : p);
    saveInventory(updated);
    setProducts(updated);
    toast({ title: "PRICE UPDATED" });
  };

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    const matchCat = !categoryFilter || p.categorySlug === categoryFilter;
    return matchSearch && matchCat;
  });

  // Branch handlers — localStorage
  const handleBranchSave = (e: React.FormEvent) => {
    e.preventDefault();
    setBranchSaving(true);
    try {
      const all = loadBranches();
      if (editBranch) {
        const updated = all.map((b) =>
          b.id === editBranch.id ? { ...b, ...branchForm } : b
        );
        saveBranchesLS(updated);
        setBranches(updated);
        toast({ title: "BRANCH UPDATED", description: branchForm.name });
      } else {
        const duplicate = all.some((b) => b.name.toLowerCase() === branchForm.name.toLowerCase());
        if (duplicate) {
          toast({ title: "CONFLICT", description: "Branch name already registered.", variant: "destructive" });
          setBranchSaving(false);
          return;
        }
        const newBranch: Branch = {
          id: Date.now().toString(),
          name: branchForm.name,
          location: branchForm.location,
          contact: branchForm.contact,
          active: true,
          createdAt: new Date().toISOString(),
        };
        const updated = [...all, newBranch];
        saveBranchesLS(updated);
        setBranches(updated);
        toast({ title: "BRANCH SECURED", description: `${newBranch.name} is now online.` });
      }
      setBranchForm({ name: "", location: "", contact: "" });
      setEditBranch(null);
    } finally {
      setBranchSaving(false);
    }
  };

  const handleBranchDelete = (id: string) => {
    const updated = loadBranches().filter((b) => b.id !== id);
    saveBranchesLS(updated);
    setBranches(updated);
    toast({ title: "Branch removed" });
    setConfirmDeleteBranch(null);
  };

  // Access code handlers — localStorage
  const handleCreateCode = (e: React.FormEvent) => {
    e.preventDefault();
    setCodeSaving(true);
    try {
      const seg = () => Math.random().toString(36).substring(2, 6).toUpperCase();
      const generated = `AXIOM-${seg()}-${seg()}`;
      const newCode: AccessCode = {
        id: Date.now().toString(),
        code: generated,
        role: codeForm.type,
        branchId: codeForm.branchId,
        label: codeForm.label,
        active: true,
        createdBy: "Admin",
        createdAt: new Date().toISOString(),
      };
      const all = loadCodes();
      const updated = [newCode, ...all];
      saveCodesLS(updated);
      setCodes(updated);
      toast({ title: "SECURITY CODE GENERATED", description: generated });
      setCodeForm({ type: "manager", branchId: "", label: "" });
    } finally {
      setCodeSaving(false);
    }
  };

  const handleToggleCode = (id: string) => {
    const updated = loadCodes().map((c) => c.id === id ? { ...c, active: !c.active } : c);
    saveCodesLS(updated);
    setCodes(updated);
  };

  const handleDeleteCode = (id: string) => {
    const updated = loadCodes().filter((c) => c.id !== id);
    saveCodesLS(updated);
    setCodes(updated);
    toast({ title: "Access code revoked" });
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  /* ── Category CRUD handlers ── */

  const handleCreateCategory = async () => {
    if (!catForm.name || !catForm.slug) return;
    setCatSaving(true);
    try {
      const res = await fetch(`${API}/categories`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      if (res.ok) {
        toast({ title: "Category created" });
        setCatForm({ name: "", slug: "", description: "" });
        setCatAutoSlug(true);
        fetchCategories();
      } else {
        const j = await res.json();
        toast({ title: "Error", description: j.message || j.error, variant: "destructive" });
      }
    } finally { setCatSaving(false); }
  };

  const handleUpdateCategory = async () => {
    if (!editCat || !catForm.name) return;
    setCatSaving(true);
    try {
      const res = await fetch(`${API}/categories/${editCat.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catForm.name, description: catForm.description }),
      });
      if (res.ok) {
        toast({ title: "Category updated" });
        setEditCat(null);
        setCatForm({ name: "", slug: "", description: "" });
        fetchCategories();
      } else {
        const j = await res.json();
        toast({ title: "Error", description: j.message || j.error, variant: "destructive" });
      }
    } finally { setCatSaving(false); }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      const res = await fetch(`${API}/categories/${id}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        toast({ title: "Category deleted" });
        setConfirmDeleteCat(null);
        fetchCategories();
      } else {
        const j = await res.json();
        toast({ title: "Cannot delete", description: j.message || j.error, variant: "destructive" });
        setConfirmDeleteCat(null);
      }
    } catch {
      toast({ title: "Error deleting category", variant: "destructive" });
      setConfirmDeleteCat(null);
    }
  };

  if (!user || !isOwner(user)) {
    return (
      <Layout>
        <div className="min-h-screen flex flex-col items-center justify-center gap-4">
          <Lock className="w-12 h-12 text-muted-foreground" />
          <p className="font-heading font-bold text-xl uppercase">Owner Access Required</p>
        </div>
      </Layout>
    );
  }

  const inputCls = "w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors";
  const labelCls = "block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5";

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-2 font-mono text-xs text-primary uppercase tracking-widest mb-3">
            <Layers className="w-3.5 h-3.5" /> Owner Panel
          </div>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-4xl md:text-5xl font-heading font-black uppercase tracking-tight">DASHBOARD</h1>
              <p className="text-muted-foreground font-mono mt-1">
                {/* S9 — Category breakdown tooltip */}
                <span
                  className="cursor-default underline-offset-2 hover:underline"
                  title={(() => {
                    const map = new Map<string, number>();
                    products.forEach(p => map.set(p.category, (map.get(p.category) || 0) + 1));
                    return Array.from(map.entries()).map(([k, v]) => `${v} ${k}`).join(" · ");
                  })()}
                >
                  {products.length} products
                </span>
                {" · "}{branches.length} branches · Owner: <span className="text-primary">{user.username}</span>
              </p>
            </div>
            {tab === "products" && view === "list" && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => exportJSON(loadInventory(), "axiom_inventory_backup.json")}
                  className="flex items-center gap-2 px-4 py-3 border border-border text-muted-foreground font-mono text-xs uppercase tracking-widest rounded-sm hover:border-primary/40 hover:text-primary transition-colors"
                  title="Export Registry"
                >
                  <Download className="w-4 h-4" /> Export
                </button>
                <button
                  onClick={() => { setFormKey(k => k + 1); setView("add"); }}
                  className="flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 transition-colors"
                >
                  <Plus className="w-4 h-4" /> New Listing
                </button>
              </div>
            )}
          </div>
        </motion.div>

        {/* ── Tactical Nav Scroll V21 ── */}
        {(() => {
          const NAV_TABS = [
            { id: "overview",       label: "Overview",       icon: BarChart3 },
            { id: "products",       label: "Products",       icon: Package },
            { id: "branches",       label: "Branches",       icon: Building2 },
            { id: "codes",          label: "Access Codes",   icon: Key },
            { id: "stock",          label: "Branch Stock",   icon: SlidersHorizontal },
            { id: "categories",     label: "Categories",     icon: Layers },
            { id: "contact",        label: "Contact",        icon: MessageSquare },
            { id: "benefits",       label: "Benefits",       icon: Star },
            { id: "slang",          label: "Slang",          icon: BookType },
            { id: "bundles",        label: "Bundles",        icon: ShoppingBag },
            { id: "compat",         label: "Will it Run",    icon: Gamepad2 },
            { id: "cod",            label: "CoD Escrow",       icon: ShieldCheck },
            { id: "logistics",      label: "Resource Logistics", icon: Truck },
            { id: "nexus",          label: "Nexus Routing",  icon: Activity },
            { id: "transmissions",  label: "Transmissions",  icon: MessageSquare },
            { id: "hub",            label: "Intelligence Hub", icon: BrainCircuit },
            { id: "home-editor",    label: "Home Editor",      icon: Pencil },
          ] as const;
          /* Drag → feeds lerp target; velocity kick on release for creamy coast */
          const onMouseDown = (e: React.MouseEvent) => {
            const nav = navRef.current; if (!nav) return;
            isDragging.current     = false;
            dragStartX.current     = e.pageX;
            dragScrollLeft.current = nav.scrollLeft;
            nav.style.cursor       = "grabbing";
            nav.style.userSelect   = "none";

            let lastX    = e.pageX;
            let lastTime = performance.now();
            let velocity = 0;            /* px/ms at release */

            const onMove = (ev: MouseEvent) => {
              const now = performance.now();
              const dt  = Math.max(1, now - lastTime);
              velocity  = (lastX - ev.pageX) / dt;   /* px/ms, positive = scroll right */
              lastX     = ev.pageX;
              lastTime  = now;
              const walk = ev.pageX - dragStartX.current;
              if (Math.abs(walk) > 3) isDragging.current = true;
              /* Direct set during drag — instant response, no lerp lag */
              const raw = dragScrollLeft.current - walk;
              const maxScroll = nav.scrollWidth - nav.clientWidth;
              nav.scrollLeft = Math.max(0, Math.min(maxScroll, raw));
              targetScroll.current = nav.scrollLeft;
              if (nav.scrollLeft <= 0 || nav.scrollLeft + nav.clientWidth >= nav.scrollWidth) {
                if (navigator.vibrate) navigator.vibrate(8);
              }
            };

            const onUp = () => {
              nav.style.cursor     = "";
              nav.style.userSelect = "";
              window.removeEventListener("mousemove", onMove);
              window.removeEventListener("mouseup",  onUp);
              /* Kick the lerp target forward by the release velocity */
              const THROW_SCALE = 120; /* tune: higher = longer coast */
              const maxScroll   = nav.scrollWidth - nav.clientWidth;
              targetScroll.current = Math.max(0, Math.min(maxScroll,
                nav.scrollLeft + velocity * THROW_SCALE
              ));
              const startGlide = (navRef.current as HTMLDivElement & { _startGlide?: () => void })?._startGlide;
              startGlide?.();
            };

            window.addEventListener("mousemove", onMove);
            window.addEventListener("mouseup",  onUp);
          };
          return (
            <div className="relative mb-8 border-b border-border" role="navigation" aria-label="Dashboard sections">
              {/* Left shadow fade — appears only when not at start */}
              <div
                className="pointer-events-none absolute left-0 top-0 bottom-0 w-20 z-10"
                style={{
                  background: "linear-gradient(to right, #050505 0%, transparent 100%)",
                  opacity: navEdge.left ? 1 : 0,
                  transition: "opacity 0.4s ease",
                }}
              />
              {/* Right shadow fade — merges with badge, covers last 80px */}
              <div
                className="pointer-events-none absolute right-0 top-0 bottom-0 w-20 z-10"
                style={{
                  background: "linear-gradient(to left, #050505 30%, transparent 100%)",
                  opacity: navEdge.right ? 1 : 0,
                  transition: "opacity 0.4s ease",
                }}
              />

              {/* Scroll track */}
              <div
                ref={navRef}
                onMouseDown={onMouseDown}
                className="flex flex-row flex-nowrap gap-0 select-none"
                style={{
                  overflowX: "auto",
                  overflowY: "hidden",
                  scrollbarWidth: "none",
                  msOverflowStyle: "none",
                  WebkitOverflowScrolling: "touch",
                  cursor: "grab",
                  willChange: "scroll-position",
                  transform: "translate3d(0,0,0)",  /* GPU layer promotion */
                } as React.CSSProperties}
              >
                {NAV_TABS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    ref={(el) => { if (el) tabElsRef.current.set(id, el); else tabElsRef.current.delete(id); }}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => { if (!isDragging.current) setTab(id as typeof tab); }}
                    style={{ flexShrink: 0, whiteSpace: "nowrap" }}
                    className={`flex items-center gap-2 px-5 py-3 font-mono text-sm uppercase tracking-wide transition-all border-b-2 -mb-px focus:outline-none ${
                      tab === id
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" /> {label}
                  </button>
                ))}
                {/* Trailing pad so the last tab clears the right fade */}
                <div style={{ flexShrink: 0, width: "5rem" }} />
              </div>

            </div>
          );
        })()}

        {/* ===================== PRODUCTS TAB ===================== */}
        {tab === "products" && (
          <>
            {/* Stats */}
            {view === "list" && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                {/* S3 — Live Value Tracker: all cards derive from products state */}
                {[
                  { label: "Total Products", value: products.length, icon: Package },
                  { label: "On Sale", value: products.filter((p) => p.salePrice).length, icon: Tag },
                  { label: "In Stock", value: products.filter((p) => p.stock > 0).length, icon: Check },
                  { label: "Out of Stock", value: products.filter((p) => p.stock === 0).length, icon: AlertTriangle },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-sm p-4">
                      <Icon className="w-4 h-4 text-muted-foreground mb-2" />
                      <p className="font-mono text-2xl font-bold">{stat.value}</p>
                      <p className="font-mono text-xs text-muted-foreground mt-0.5">{stat.label}</p>
                    </motion.div>
                  );
                })}
                {/* Inventory Value */}
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-sm p-4">
                  <DollarSign className="w-4 h-4 text-muted-foreground mb-2" />
                  <p className="font-mono text-2xl font-bold text-primary">
                    ${products.reduce((sum, p) => sum + (p.salePrice ?? p.basePrice) * p.stock, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground mt-0.5">Inventory Value</p>
                </motion.div>
              </div>
            )}

            <AnimatePresence mode="wait">
              {view === "add" && (
                <motion.div key="add" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="bg-card border border-border rounded-sm p-6 mb-8">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="font-heading font-bold text-xl uppercase flex items-center gap-2"><Plus className="w-5 h-5 text-primary" /> New Listing</h2>
                      <p className="font-mono text-xs text-muted-foreground mt-1">Add new hardware to the local inventory registry</p>
                    </div>
                    <button onClick={() => setView("list")} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
                  </div>
                  <ProductForm key={formKey} onSave={handleCreate} onCancel={() => setView("list")} saving={saving} availableCategories={categories} />
                </motion.div>
              )}
              {view === "edit" && editProduct && (
                <motion.div key="edit" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="bg-card border border-border rounded-sm p-6 mb-8">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="font-heading font-bold text-xl uppercase flex items-center gap-2"><Pencil className="w-5 h-5 text-primary" /> Update Listing</h2>
                      <p className="font-mono text-xs text-muted-foreground mt-1 truncate max-w-sm">{editProduct.name}</p>
                    </div>
                    <button onClick={() => { setView("list"); setEditProduct(null); }} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
                  </div>
                  <ProductForm
                    initial={{ ...editProduct, basePrice: String(editProduct.basePrice), salePrice: editProduct.salePrice !== null ? String(editProduct.salePrice) : "", stock: String(editProduct.stock) } as FormData}
                    onSave={handleUpdate}
                    onCancel={() => { setView("list"); setEditProduct(null); }}
                    saving={saving}
                    availableCategories={categories}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {view === "list" && (
              <div>
                {/* Search / filter bar */}
                <div className="flex items-center gap-3 mb-5 flex-wrap">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Global search..." className="w-full pl-9 pr-4 py-2 bg-card border border-border rounded-sm font-mono text-sm focus:outline-none focus:border-primary transition-colors" />
                  </div>
                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="pl-8 pr-4 py-2 bg-card border border-border rounded-sm font-mono text-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
                    >
                      <option value="">All Categories</option>
                      {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                    </select>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">{filtered.length} result{filtered.length !== 1 ? "s" : ""}</span>

                  {/* S8 — Bulk purge */}
                  {selectedIds.size > 0 && (
                    <button
                      onClick={() => {
                        const snapshot = loadInventory();
                        const updated = snapshot.filter((p) => !selectedIds.has(p.id));
                        saveInventory(updated);
                        setProducts(updated);
                        appendAuditLog(user?.username ?? "OPERATOR", `bulk-purged ${selectedIds.size} listing(s)`);
                        setSelectedIds(new Set());
                        toast({ title: `BULK PURGE: ${selectedIds.size} LISTINGS DELETED`, variant: "destructive" });
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 border border-destructive/50 text-destructive font-mono text-xs uppercase rounded-sm hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Purge {selectedIds.size} selected
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="space-y-2">{Array(5).fill(0).map((_, i) => <div key={i} className="h-16 bg-card border border-border rounded-sm animate-pulse" />)}</div>
                ) : (
                  <div className="border border-border rounded-sm overflow-hidden">
                    {/* Table header */}
                    <div className="grid grid-cols-[auto_auto_1fr_auto_auto_auto_auto] gap-0 bg-muted/20 px-4 py-2.5 border-b border-border items-center">
                      {/* S8 — Select-all checkbox */}
                      <input
                        type="checkbox"
                        className="mr-3 accent-primary"
                        checked={selectedIds.size === filtered.length && filtered.length > 0}
                        onChange={(e) => setSelectedIds(e.target.checked ? new Set(filtered.map(p => p.id)) : new Set())}
                      />
                      {["Image", "Product", "Price", "Stock", "Category", "Actions"].map((h) => (
                        <span key={h} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{h}</span>
                      ))}
                    </div>
                    <div className="divide-y divide-border">
                      <AnimatePresence initial={false}>
                        {filtered.map((p, i) => {
                          const fallbackImg = `https://picsum.photos/seed/${p.slug}/80/80`;
                          const imageUrl = p.imageUrl || fallbackImg;
                          const isCritical = p.stock > 0 && p.stock < 5;
                          const isOut = p.stock === 0;
                          const status = deriveStockStatus(p.stock);
                          const isInlineEdit = inlineEditId === p.id;
                          return (
                            <motion.div
                              key={p.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ delay: i * 0.02 }}
                              className="grid grid-cols-[auto_auto_1fr_auto_auto_auto_auto] items-center gap-4 px-4 py-3 hover:bg-muted/10 transition-colors"
                              style={isOut || isCritical ? { background: "rgba(220,38,38,0.06)" } : undefined}
                            >
                              {/* S8 — Row checkbox */}
                              <input
                                type="checkbox"
                                className="accent-primary"
                                checked={selectedIds.has(p.id)}
                                onChange={(e) => setSelectedIds(prev => {
                                  const next = new Set(prev);
                                  e.target.checked ? next.add(p.id) : next.delete(p.id);
                                  return next;
                                })}
                              />
                              {/* S7 — Image with fallback */}
                              <img
                                src={imageUrl}
                                alt={p.name}
                                className="w-10 h-10 object-cover rounded-full bg-muted shrink-0 border border-border/50"
                                onError={(e) => {
                                  const img = e.target as HTMLImageElement;
                                  if (img.src !== fallbackImg) img.src = fallbackImg;
                                }}
                              />
                              <div className="min-w-0">
                                <p className="font-heading font-bold text-sm truncate">{p.name}</p>
                                <p className="font-mono text-[10px] text-muted-foreground truncate">{p.sku}</p>
                              </div>
                              {/* S4 — Inline Price Edit: click price to edit */}
                              <div className="text-right shrink-0">
                                {isInlineEdit ? (
                                  <div className="flex items-center gap-1">
                                    <span className="font-mono text-xs text-muted-foreground">$</span>
                                    <input
                                      autoFocus
                                      type="number" step="0.01" min="0"
                                      value={inlineEditPrice}
                                      onChange={(e) => setInlineEditPrice(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          const val = parseFloat(inlineEditPrice);
                                          if (!isNaN(val) && val > 0) {
                                            handlePriceUpdate(p.id, val, p.salePrice);
                                          }
                                          setInlineEditId(null);
                                        }
                                        if (e.key === "Escape") setInlineEditId(null);
                                      }}
                                      onBlur={() => {
                                        const val = parseFloat(inlineEditPrice);
                                        if (!isNaN(val) && val > 0) handlePriceUpdate(p.id, val, p.salePrice);
                                        setInlineEditId(null);
                                      }}
                                      className="w-20 bg-background border border-primary rounded-sm px-1.5 py-0.5 font-mono text-xs focus:outline-none"
                                    />
                                  </div>
                                ) : (
                                  <p
                                    className={`font-mono text-sm font-bold cursor-pointer hover:text-primary transition-colors ${p.salePrice ? "text-primary" : ""}`}
                                    onClick={() => { setInlineEditId(p.id); setInlineEditPrice(String(p.salePrice ?? p.basePrice)); }}
                                    title="Click to quick-edit price"
                                  >
                                    ${(p.salePrice ?? p.basePrice).toLocaleString()}
                                  </p>
                                )}
                                {p.salePrice && <p className="font-mono text-[10px] text-muted-foreground line-through">${p.basePrice.toLocaleString()}</p>}
                              </div>
                              {/* S2 — OUT OF STOCK badge pulses red */}
                              <div className="shrink-0 text-center">
                                <span className={`font-mono text-xs font-bold tabular-nums px-2 py-1 rounded-sm ${isOut ? "bg-destructive/20 text-destructive animate-pulse" : isCritical ? "bg-orange-400/20 text-orange-400" : "bg-green-500/10 text-green-400"}`}>
                                  {isOut ? "OUT" : p.stock}
                                </span>
                                <p className={`font-mono text-[9px] uppercase mt-0.5 ${isOut ? "text-destructive" : isCritical ? "text-orange-400" : "text-muted-foreground"}`}>{status}</p>
                              </div>
                              <span className="font-mono text-xs text-muted-foreground shrink-0">{p.category}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button onClick={() => setPriceModal(p)} title="Edit price (modal)" className="p-1.5 text-muted-foreground hover:text-primary border border-transparent hover:border-primary/30 rounded-sm transition-all"><DollarSign className="w-3.5 h-3.5" /></button>
                                <button onClick={() => { setEditProduct(p); setView("edit"); }} title="Modify listing" className="p-1.5 text-muted-foreground hover:text-primary border border-transparent hover:border-primary/30 rounded-sm transition-all"><Pencil className="w-3.5 h-3.5" /></button>
                                {confirmDelete === p.id ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => handleDelete(p.id)} className="p-1.5 text-destructive border border-destructive/30 rounded-sm hover:bg-destructive/10 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => setConfirmDelete(null)} className="p-1.5 text-muted-foreground border border-border rounded-sm hover:bg-muted/30 transition-colors"><X className="w-3.5 h-3.5" /></button>
                                  </div>
                                ) : (
                                  <button onClick={() => setConfirmDelete(p.id)} title="Purge listing" className="p-1.5 text-muted-foreground hover:text-destructive border border-transparent hover:border-destructive/30 rounded-sm transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                                )}
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                      {filtered.length === 0 && <div className="py-12 text-center font-mono text-sm text-muted-foreground">No products found</div>}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ===================== BRANCHES TAB ===================== */}
        {tab === "branches" && (
          <div className="space-y-6">
            {/* Create/Edit Branch form */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h2 className="font-heading font-bold text-lg uppercase mb-5 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" /> {editBranch ? "Edit Branch" : "Add New Branch"}
              </h2>
              <form onSubmit={handleBranchSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Branch Name *</label>
                  <input className={inputCls} value={branchForm.name} onChange={(e) => setBranchForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Downtown Hub" required />
                </div>
                <div>
                  <label className={labelCls}>Location</label>
                  <input className={inputCls} value={branchForm.location} onChange={(e) => setBranchForm((f) => ({ ...f, location: e.target.value }))} placeholder="City, State" />
                </div>
                <div>
                  <label className={labelCls}>Contact</label>
                  <input className={inputCls} value={branchForm.contact} onChange={(e) => setBranchForm((f) => ({ ...f, contact: e.target.value }))} placeholder="Email or phone" />
                </div>
                <div className="md:col-span-3 flex gap-3">
                  <button type="submit" disabled={branchSaving} className="px-6 py-2.5 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2">
                    {branchSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
                    {editBranch ? "Save Changes" : "Create Branch"}
                  </button>
                  {editBranch && (
                    <button type="button" onClick={() => { setEditBranch(null); setBranchForm({ name: "", location: "", contact: "" }); }} className="px-5 py-2.5 border border-border font-mono text-sm rounded-sm hover:bg-muted/20 transition-colors">Cancel</button>
                  )}
                </div>
              </form>
            </div>

            {/* Branches list */}
            <div className="space-y-3">
              {branches.length === 0 ? (
                <div className="py-12 text-center font-mono text-sm text-muted-foreground/40 border border-dashed border-border/40 rounded-sm tracking-widest uppercase">No data found in local registry</div>
              ) : (
                branches.map((branch) => (
                  <motion.div key={branch.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-sm p-5 flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-start gap-4">
                      <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${branch.active ? "bg-green-400" : "bg-muted-foreground"}`} />
                      <div>
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-heading font-bold text-lg uppercase">{branch.name}</h3>
                          <span className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-sm border ${branch.active ? "border-green-400/40 bg-green-400/10 text-green-400" : "border-border text-muted-foreground"}`}>{branch.active ? "Active" : "Inactive"}</span>
                        </div>
                        <div className="flex items-center gap-4 flex-wrap">
                          {branch.location && <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground"><MapPin className="w-3 h-3" />{branch.location}</span>}
                          {branch.contact && <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground"><Phone className="w-3 h-3" />{branch.contact}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => { setEditBranch(branch); setBranchForm({ name: branch.name, location: branch.location, contact: branch.contact }); }} className="p-2 text-muted-foreground hover:text-primary border border-transparent hover:border-primary/30 rounded-sm transition-all"><Pencil className="w-4 h-4" /></button>
                      {confirmDeleteBranch === branch.id ? (
                        <div className="flex gap-1">
                          <button onClick={() => handleBranchDelete(branch.id)} className="p-2 text-destructive border border-destructive/30 rounded-sm hover:bg-destructive/10 transition-colors"><Check className="w-4 h-4" /></button>
                          <button onClick={() => setConfirmDeleteBranch(null)} className="p-2 text-muted-foreground border border-border rounded-sm"><X className="w-4 h-4" /></button>
                        </div>
                      ) : (
                        <button onClick={() => setConfirmDeleteBranch(branch.id)} className="p-2 text-muted-foreground hover:text-destructive border border-transparent hover:border-destructive/30 rounded-sm transition-all"><Trash2 className="w-4 h-4" /></button>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ===================== ACCESS CODES TAB ===================== */}
        {tab === "codes" && (
          <div className="space-y-6">
            {/* Generate code form */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h2 className="font-heading font-bold text-lg uppercase mb-5 flex items-center gap-2">
                <Key className="w-5 h-5 text-primary" /> Generate Access Code
              </h2>
              <form onSubmit={handleCreateCode} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Role Type *</label>
                  <select className={inputCls} value={codeForm.type} onChange={(e) => setCodeForm((f) => ({ ...f, type: e.target.value }))}>
                    <option value="owner">Owner</option>
                    <option value="manager">Manager</option>
                    <option value="employee">Employee</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Branch <span className="normal-case tracking-normal text-muted-foreground/60">(managers only)</span></label>
                  <select className={inputCls} value={codeForm.branchId} onChange={(e) => setCodeForm((f) => ({ ...f, branchId: e.target.value }))}>
                    <option value="">No branch</option>
                    {branches.length === 0
                      ? <option disabled>No branches available — Create one first</option>
                      : branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)
                    }
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Label <span className="normal-case tracking-normal text-muted-foreground/60">optional</span></label>
                  <input className={inputCls} value={codeForm.label} onChange={(e) => setCodeForm((f) => ({ ...f, label: e.target.value }))} placeholder="e.g. Sarah – Downtown Manager" />
                </div>
                <div className="md:col-span-3">
                  <button type="submit" disabled={codeSaving} className="px-6 py-2.5 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2">
                    {codeSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Key className="w-4 h-4" />}
                    Generate Code
                  </button>
                </div>
              </form>
            </div>

            {/* Codes list */}
            <div className="border border-border rounded-sm overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-0 bg-muted/20 px-4 py-2.5 border-b border-border">
                {["Code / Label", "Type", "Branch", "Status", "Actions"].map((h) => (
                  <span key={h} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{h}</span>
                ))}
              </div>
              <div className="divide-y divide-border">
                {codes.length === 0 ? (
                  <div className="py-12 text-center font-mono text-sm text-muted-foreground/40 tracking-widest uppercase">No data found in local registry</div>
                ) : (
                  codes.map((code) => {
                    const branch = branches.find((b) => b.id === code.branchId);
                    return (
                      <motion.div key={code.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-4 px-4 py-3 hover:bg-muted/10 transition-colors">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <code className={`font-mono text-sm font-bold tracking-widest ${code.active ? "text-primary" : "text-muted-foreground line-through"}`}>{code.code}</code>
                            <button onClick={() => copyToClipboard(code.code)} className="text-muted-foreground hover:text-primary transition-colors">
                              {copiedCode === code.code ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                          {code.label && <p className="font-mono text-xs text-muted-foreground mt-0.5">{code.label}</p>}
                        </div>
                        <span className={`font-mono text-xs px-2 py-1 rounded-sm ${code.role === "owner" ? "bg-yellow-400/20 text-yellow-400" : code.role === "manager" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                          {code.role}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">{branch?.name || "—"}</span>
                        <span className={`font-mono text-xs px-2 py-1 rounded-sm ${code.active ? "bg-green-400/20 text-green-400" : "bg-muted text-muted-foreground"}`}>
                          {code.active ? "Valid" : "Revoked"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => handleToggleCode(code.id)} title={code.active ? "Revoke" : "Restore"} className="p-1.5 text-muted-foreground hover:text-primary border border-transparent hover:border-primary/30 rounded-sm transition-all">
                            {code.active ? <ToggleRight className="w-4 h-4 text-primary" /> : <ToggleLeft className="w-4 h-4" />}
                          </button>
                          <button onClick={() => handleDeleteCode(code.id)} className="p-1.5 text-muted-foreground hover:text-destructive border border-transparent hover:border-destructive/30 rounded-sm transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================== OVERVIEW TAB ===================== */}
        {tab === "overview" && (
          <div className="space-y-8">
            {/* Key metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: "Total Products",
                  value: products.length,
                  sub: `${products.filter((p) => p.salePrice).length} on sale`,
                  icon: Package,
                  color: "text-primary",
                  bg: "bg-primary/10",
                },
                {
                  label: "Inventory Value",
                  value: `$${products.reduce((sum, p) => sum + (p.salePrice ?? p.basePrice) * p.stock, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
                  sub: `${products.reduce((sum, p) => sum + p.stock, 0).toLocaleString()} units total`,
                  icon: DollarSign,
                  color: "text-green-400",
                  bg: "bg-green-400/10",
                },
                {
                  label: "Active Branches",
                  value: branches.filter((b) => b.active).length,
                  sub: `${branches.length} total`,
                  icon: Building2,
                  color: "text-blue-400",
                  bg: "bg-blue-400/10",
                },
                {
                  label: "Access Codes",
                  value: codes.filter((c) => c.active).length,
                  sub: `${codes.length} total issued`,
                  icon: Key,
                  color: "text-yellow-400",
                  bg: "bg-yellow-400/10",
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-card border border-border rounded-sm p-5"
                  >
                    <div className={`w-8 h-8 rounded-sm ${stat.bg} flex items-center justify-center mb-3`}>
                      <Icon className={`w-4 h-4 ${stat.color}`} />
                    </div>
                    <p className={`font-mono text-3xl font-bold ${stat.color}`}>{stat.value}</p>
                    <p className="font-heading font-bold text-sm uppercase mt-1">{stat.label}</p>
                    <p className="font-mono text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
                  </motion.div>
                );
              })}
            </div>

            {/* Sales Charts */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Monthly Revenue */}
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="bg-card border border-border rounded-sm p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <h3 className="font-heading font-bold uppercase text-sm">Monthly Revenue</h3>
                  </div>
                  {salesData.monthly.length > 0 && (
                    <span className="font-mono text-xs text-muted-foreground">
                      ${salesData.monthly.reduce((s, r) => s + r.revenue, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} total
                    </span>
                  )}
                </div>
                {salesData.monthly.length === 0 ? (
                  <div className="h-44 flex items-center justify-center font-mono text-xs text-muted-foreground">Loading...</div>
                ) : (
                  <ResponsiveContainer width="100%" height={176}>
                    <AreaChart data={salesData.monthly} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="monthlyGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#00F0FF" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#00F0FF" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: "#6b7280", fontSize: 10, fontFamily: "monospace" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: string) => {
                          const [, m] = v.split("-");
                          return ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][parseInt(m) - 1] || v;
                        }}
                      />
                      <YAxis
                        tick={{ fill: "#6b7280", fontSize: 10, fontFamily: "monospace" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                      />
                      <Tooltip
                        contentStyle={{ background: "#09090B", border: "1px solid #27272a", borderRadius: "2px", fontFamily: "monospace", fontSize: "12px" }}
                        labelStyle={{ color: "#00F0FF", marginBottom: 4 }}
                        itemStyle={{ color: "#a1a1aa" }}
                        formatter={(v: number) => [`$${v.toLocaleString()}`, "Revenue"]}
                        labelFormatter={(v: string) => {
                          const [yr, m] = v.split("-");
                          const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                          return `${months[parseInt(m) - 1]} ${yr}`;
                        }}
                      />
                      <Area type="monotone" dataKey="revenue" stroke="#00F0FF" strokeWidth={2} fill="url(#monthlyGrad)" dot={false} activeDot={{ r: 4, fill: "#00F0FF", strokeWidth: 0 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </motion.div>

              {/* Daily Orders */}
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="bg-card border border-border rounded-sm p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <h3 className="font-heading font-bold uppercase text-sm">Daily Sales — Last 30 Days</h3>
                  </div>
                  {salesData.daily.length > 0 && (
                    <span className="font-mono text-xs text-muted-foreground">
                      {salesData.daily.reduce((s, r) => s + r.orders, 0)} orders
                    </span>
                  )}
                </div>
                {salesData.daily.length === 0 ? (
                  <div className="h-44 flex items-center justify-center font-mono text-xs text-muted-foreground">Loading...</div>
                ) : (
                  <ResponsiveContainer width="100%" height={176}>
                    <BarChart data={salesData.daily} margin={{ top: 4, right: 0, left: -20, bottom: 0 }} barCategoryGap="30%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: "#6b7280", fontSize: 10, fontFamily: "monospace" }}
                        axisLine={false}
                        tickLine={false}
                        interval={6}
                        tickFormatter={(v: string) => {
                          const d = new Date(v + "T00:00:00");
                          return `${d.getMonth() + 1}/${d.getDate()}`;
                        }}
                      />
                      <YAxis
                        tick={{ fill: "#6b7280", fontSize: 10, fontFamily: "monospace" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                      />
                      <Tooltip
                        contentStyle={{ background: "#09090B", border: "1px solid #27272a", borderRadius: "2px", fontFamily: "monospace", fontSize: "12px" }}
                        labelStyle={{ color: "#00F0FF", marginBottom: 4 }}
                        itemStyle={{ color: "#a1a1aa" }}
                        formatter={(v: number, name: string) => [name === "revenue" ? `$${v.toLocaleString()}` : v, name === "revenue" ? "Revenue" : "Orders"]}
                        labelFormatter={(v: string) => {
                          const d = new Date(v + "T00:00:00");
                          return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                        }}
                      />
                      <Bar dataKey="revenue" fill="#00F0FF" fillOpacity={0.8} radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </motion.div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Category breakdown */}
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card border border-border rounded-sm p-6">
                <div className="flex items-center gap-2 mb-5">
                  <Boxes className="w-4 h-4 text-primary" />
                  <h3 className="font-heading font-bold uppercase text-sm">Category Breakdown</h3>
                </div>
                <div className="space-y-3">
                  {CATEGORIES.map((cat) => {
                    const catProducts = products.filter((p) => p.categorySlug === cat.slug);
                    const catValue = catProducts.reduce((sum, p) => sum + (p.salePrice ?? p.basePrice), 0);
                    const pct = products.length > 0 ? Math.round((catProducts.length / products.length) * 100) : 0;
                    return (
                      <div key={cat.slug}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-xs text-muted-foreground uppercase tracking-wide">{cat.label}</span>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs text-muted-foreground">${catValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                            <span className="font-mono text-xs font-bold text-foreground w-6 text-right">{catProducts.length}</span>
                          </div>
                        </div>
                        <div className="h-1 bg-muted rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ delay: 0.2, duration: 0.6, ease: "easeOut" }}
                            className="h-full bg-primary rounded-full"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              {/* Low stock alerts */}
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="bg-card border border-border rounded-sm p-6">
                <div className="flex items-center gap-2 mb-5">
                  <AlertTriangle className="w-4 h-4 text-orange-400" />
                  <h3 className="font-heading font-bold uppercase text-sm">Stock Alerts</h3>
                  {products.filter((p) => p.stock <= 5).length > 0 && (
                    <span className="ml-auto font-mono text-[10px] px-2 py-0.5 bg-orange-400/15 text-orange-400 border border-orange-400/30 rounded-sm">
                      {products.filter((p) => p.stock <= 5).length} items
                    </span>
                  )}
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {products.filter((p) => p.stock <= 5).length === 0 ? (
                    <div className="py-8 text-center">
                      <Check className="w-8 h-8 text-green-400 mx-auto mb-2" />
                      <p className="font-mono text-xs text-muted-foreground">All products well stocked</p>
                    </div>
                  ) : (
                    products
                      .filter((p) => p.stock <= 5)
                      .sort((a, b) => a.stock - b.stock)
                      .map((p) => (
                        <div key={p.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                          <img src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/40/40`} alt={p.name} className="w-8 h-8 object-cover rounded-sm bg-muted shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-xs truncate">{p.name}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">{p.sku}</p>
                          </div>
                          <span className={`font-mono text-xs font-bold px-2 py-1 rounded-sm shrink-0 ${p.stock === 0 ? "bg-destructive/20 text-destructive" : "bg-orange-400/15 text-orange-400"}`}>
                            {p.stock === 0 ? "OUT" : `${p.stock} left`}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </motion.div>
            </div>

            {/* Branches summary */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card border border-border rounded-sm p-6">
              <div className="flex items-center gap-2 mb-5">
                <Activity className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold uppercase text-sm">Branch Activity</h3>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{branches.length} branches registered</span>
              </div>
              {branches.length === 0 ? (
                <p className="font-mono text-sm text-muted-foreground text-center py-6">No branches created yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {branches.map((b) => (
                    <div key={b.id} className="border border-border rounded-sm p-4 flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${b.active ? "bg-green-400" : "bg-muted-foreground"}`} />
                      <div className="min-w-0">
                        <p className="font-heading font-bold text-sm uppercase truncate">{b.name}</p>
                        {b.location && <p className="font-mono text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3 shrink-0" />{b.location}</p>}
                        <p className={`font-mono text-[10px] mt-1 ${b.active ? "text-green-400" : "text-muted-foreground"}`}>{b.active ? "● Active" : "○ Inactive"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>

            {/* Recent codes */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="bg-card border border-border rounded-sm p-6">
              <div className="flex items-center gap-2 mb-5">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold uppercase text-sm">Recent Access Codes</h3>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{codes.filter((c) => c.active).length} active</span>
              </div>
              {codes.length === 0 ? (
                <p className="font-mono text-sm text-muted-foreground text-center py-6">No access codes generated yet.</p>
              ) : (
                <div className="space-y-2">
                  {codes.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                      <span className={`font-mono text-xs font-bold tracking-wider ${c.active ? "text-primary" : "text-muted-foreground line-through"}`}>{c.code}</span>
                      <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-sm ml-auto ${c.type === "owner" ? "bg-yellow-400/20 text-yellow-400" : c.type === "manager" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>{c.type}</span>
                      {c.label && <span className="font-mono text-[10px] text-muted-foreground hidden sm:block truncate max-w-[120px]">{c.label}</span>}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>

            {/* Stock Heatmap (Directive: stock visualization) */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-card border border-border rounded-sm p-6">
              <div className="flex items-center gap-2 mb-5">
                <BarChart3 className="w-4 h-4 text-primary" />
                <h3 className="font-heading font-bold uppercase text-sm">Stock Heatmap</h3>
                <span className="ml-auto font-mono text-xs text-muted-foreground">{products.reduce((s, p) => s + p.stock, 0)} total units</span>
              </div>
              <div className="space-y-2">
                {CATEGORIES.map((cat) => {
                  const catProds = products.filter((p) => p.categorySlug === cat.slug);
                  const totalStock = catProds.reduce((s, p) => s + p.stock, 0);
                  const outOfStock = catProds.filter((p) => p.stock === 0).length;
                  const lowStock   = catProds.filter((p) => p.stock > 0 && p.stock <= 5).length;
                  const maxStock   = Math.max(...CATEGORIES.map((c) => products.filter((p) => p.categorySlug === c.slug).reduce((s, p) => s + p.stock, 0)), 1);
                  const pct = Math.round((totalStock / maxStock) * 100);
                  const heatColor = totalStock === 0 ? "bg-destructive" : lowStock > 0 ? "bg-yellow-400" : "bg-primary";
                  return (
                    <div key={cat.slug} className="flex items-center gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground w-28 shrink-0">{cat.label}</span>
                      <div className="flex-1 h-5 bg-muted rounded-sm overflow-hidden relative">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: 0.35, duration: 0.7, ease: "easeOut" }}
                          className={`h-full ${heatColor} opacity-70 rounded-sm`}
                        />
                        <div className="absolute inset-0 flex items-center px-2">
                          {outOfStock > 0 && <span className="font-mono text-[9px] text-destructive ml-auto">{outOfStock} OUT</span>}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground w-12 text-right">{totalStock} u.</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border">
                <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-primary opacity-70" /><span className="font-mono text-[10px] text-muted-foreground">Healthy</span></div>
                <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-yellow-400" /><span className="font-mono text-[10px] text-muted-foreground">Low Stock</span></div>
                <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-destructive" /><span className="font-mono text-[10px] text-muted-foreground">Critical</span></div>
              </div>
            </motion.div>

            {/* Factory Reset (Directive: destructive housekeeping) */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="bg-card border border-destructive/30 rounded-sm p-6">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-destructive" />
                <h3 className="font-heading font-bold uppercase text-sm text-destructive">Factory Reset</h3>
              </div>
              <p className="font-mono text-xs text-muted-foreground mb-4">
                Wipes ALL <code className="text-destructive">axiom_*</code> localStorage keys — inventory, branches, access codes, contact settings, support tickets, analytics, preferences and theme. This action is irreversible.
              </p>
              {!factoryResetConfirm ? (
                <button
                  onClick={() => setFactoryResetConfirm(true)}
                  className="flex items-center gap-2 px-5 py-2.5 border border-destructive/50 text-destructive font-mono text-xs uppercase tracking-widest hover:bg-destructive/10 transition-colors rounded-sm"
                >
                  <Trash2 className="w-4 h-4" /> Initiate Factory Reset
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-destructive uppercase tracking-widest animate-pulse">⚠ Confirm wipe?</span>
                  <button
                    onClick={() => {
                      Object.keys(localStorage)
                        .filter((k) => k.startsWith("axiom_"))
                        .forEach((k) => localStorage.removeItem(k));
                      setFactoryResetConfirm(false);
                      setProducts([]);
                      setBranches([]);
                      setCodes([]);
                      toast({ title: "Factory Reset Complete", description: "All axiom_* data wiped from registry.", variant: "destructive" });
                    }}
                    className="px-4 py-2 bg-destructive text-white font-mono text-xs uppercase tracking-widest hover:bg-destructive/80 transition-colors rounded-sm"
                  >
                    Confirm Wipe
                  </button>
                  <button
                    onClick={() => setFactoryResetConfirm(false)}
                    className="px-4 py-2 border border-border text-muted-foreground font-mono text-xs uppercase tracking-widest hover:text-foreground transition-colors rounded-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* ===================== BRANCH STOCK TAB ===================== */}
        {tab === "stock" && (
          <div className="space-y-6">
            {/* Branch selector header */}
            <div className="flex items-center gap-4 flex-wrap">
              <h2 className="font-heading font-bold text-xl uppercase flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-primary" /> Branch Stock Management
              </h2>
              {branches.length > 0 ? (
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="bg-card border border-border rounded-sm px-4 py-2 font-mono text-sm text-foreground focus:outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>{b.name}</option>
                  ))}
                </select>
              ) : (
                <span className="font-mono text-sm text-muted-foreground">No branches yet — create one in the Branches tab.</span>
              )}
            </div>

            {/* Table */}
            {branches.length > 0 && (
              <div className="border border-border rounded-sm overflow-hidden">
                {/* Table header */}
                <div className="grid grid-cols-[2fr_80px_80px_90px_80px_1fr] gap-0 bg-muted/30 px-4 py-2.5 border-b border-border">
                  {["Product", "Available", "Stock", "Discount %", "Featured", "Notes"].map((h) => (
                    <span key={h} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{h}</span>
                  ))}
                </div>

                {/* Table body */}
                {branchStockLoading ? (
                  <div className="space-y-0">
                    {Array(8).fill(0).map((_, i) => (
                      <div key={i} className="h-14 border-b border-border animate-pulse bg-card/50 last:border-0" />
                    ))}
                  </div>
                ) : branchProducts.length === 0 ? (
                  <div className="py-16 text-center font-mono text-sm text-muted-foreground">No products found.</div>
                ) : (
                  <div className="divide-y divide-border">
                    {branchProducts.map((p) => {
                      const bd = p.branchData;
                      const available = bd?.available ?? true;
                      const featured = bd?.featured ?? false;
                      const stock = bd?.stock ?? p.stock;
                      const discount = bd?.discount ?? "0";
                      const notes = bd?.notes ?? "";

                      return (
                        <div key={p.id} className="grid grid-cols-[2fr_80px_80px_90px_80px_1fr] items-center gap-3 px-4 py-3 hover:bg-muted/10 transition-colors">
                          {/* Product */}
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.imageUrl || `https://picsum.photos/seed/${p.slug}/40/40`}
                              alt={p.name}
                              className="w-8 h-8 object-cover rounded-sm bg-muted shrink-0"
                            />
                            <span className="font-heading font-bold text-sm truncate">{p.name}</span>
                          </div>

                          {/* Available toggle */}
                          <button
                            onClick={() => handleBranchProductField(p.id, "available", !available)}
                            className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ${available ? "bg-primary" : "bg-border"}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${available ? "translate-x-5" : "translate-x-0"}`} />
                          </button>

                          {/* Stock input */}
                          <input
                            type="number"
                            min="0"
                            defaultValue={String(stock)}
                            key={`stock-${p.id}-${selectedBranchId}`}
                            onBlur={(e) => handleBranchProductField(p.id, "stock", parseInt(e.target.value) || 0)}
                            className={`w-full bg-background border rounded-sm px-2 py-1.5 font-mono text-sm text-center focus:outline-none focus:border-primary transition-colors ${savingCell === `${p.id}-stock` ? "border-primary/50 animate-pulse" : "border-border"}`}
                          />

                          {/* Discount input */}
                          <input
                            type="number"
                            min="0"
                            max="100"
                            defaultValue={String(parseFloat(discount || "0"))}
                            key={`disc-${p.id}-${selectedBranchId}`}
                            onBlur={(e) => handleBranchProductField(p.id, "discount", e.target.value)}
                            className={`w-full bg-background border rounded-sm px-2 py-1.5 font-mono text-sm text-center focus:outline-none focus:border-primary transition-colors ${savingCell === `${p.id}-discount` ? "border-primary/50 animate-pulse" : "border-border"}`}
                          />

                          {/* Featured toggle */}
                          <button
                            onClick={() => handleBranchProductField(p.id, "featured", !featured)}
                            className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ${featured ? "bg-primary" : "bg-border"}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${featured ? "translate-x-5" : "translate-x-0"}`} />
                          </button>

                          {/* Notes input */}
                          <input
                            type="text"
                            defaultValue={notes}
                            key={`notes-${p.id}-${selectedBranchId}`}
                            placeholder="Notes..."
                            onBlur={(e) => handleBranchProductField(p.id, "notes", e.target.value)}
                            className="w-full bg-background border border-border rounded-sm px-2.5 py-1.5 font-mono text-xs text-muted-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ===================== CATEGORIES TAB ===================== */}
        {tab === "categories" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl uppercase flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" /> Category Management
              </h2>
              <p className="font-mono text-xs text-muted-foreground">{categories.length} categories</p>
            </div>

            {/* ── Create / Edit form ── */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h3 className="font-heading font-bold uppercase tracking-wider mb-5 pb-3 border-b border-border">
                {editCat ? `Editing: ${editCat.name}` : "Add New Category"}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5`}>Name *</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={catForm.name}
                    placeholder="e.g. Cooling"
                    onChange={(e) => {
                      const name = e.target.value;
                      setCatForm((f) => ({
                        ...f,
                        name,
                        slug: catAutoSlug && !editCat
                          ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
                          : f.slug,
                      }));
                    }}
                  />
                </div>
                {!editCat && (
                  <div>
                    <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Slug *</label>
                    <input
                      className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                      value={catForm.slug}
                      placeholder="e.g. cooling"
                      onChange={(e) => { setCatAutoSlug(false); setCatForm((f) => ({ ...f, slug: e.target.value })); }}
                    />
                  </div>
                )}
                <div className={editCat ? "sm:col-span-2" : "sm:col-span-2"}>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Description</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={catForm.description}
                    placeholder="Optional short description"
                    onChange={(e) => setCatForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border">
                {editCat ? (
                  <>
                    <button
                      onClick={handleUpdateCategory}
                      disabled={catSaving || !catForm.name}
                      className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
                    >
                      {catSaving ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
                      Save Changes
                    </button>
                    <button
                      onClick={() => { setEditCat(null); setCatForm({ name: "", slug: "", description: "" }); setCatAutoSlug(true); }}
                      className="px-5 py-2.5 border border-border rounded-sm font-heading font-bold uppercase text-sm hover:border-foreground/30 transition-colors"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleCreateCategory}
                    disabled={catSaving || !catForm.name || !catForm.slug}
                    className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
                  >
                    {catSaving ? <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
                    Create Category
                  </button>
                )}
              </div>
            </div>

            {/* ── Category list ── */}
            <div className="border border-border rounded-sm overflow-hidden">
              <div className="grid grid-cols-[2fr_1fr_1fr_auto] gap-4 bg-muted/30 px-5 py-3 border-b border-border">
                {["Name", "Slug", "Products", "Actions"].map((h) => (
                  <span key={h} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{h}</span>
                ))}
              </div>

              {categories.length === 0 ? (
                <div className="py-16 text-center font-mono text-sm text-muted-foreground">
                  No categories yet. Create your first one above.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {categories.map((cat) => (
                    <div key={cat.id} className="grid grid-cols-[2fr_1fr_1fr_auto] gap-4 items-center px-5 py-4 hover:bg-muted/10 transition-colors">
                      <div>
                        <p className="font-heading font-bold text-sm">{cat.name}</p>
                        {cat.description && <p className="font-mono text-xs text-muted-foreground truncate max-w-[200px]">{cat.description}</p>}
                      </div>
                      <span className="font-mono text-xs text-muted-foreground">{cat.slug}</span>
                      <span className="font-mono text-sm">{cat.count ?? 0}</span>
                      <div className="flex items-center gap-2">
                        {confirmDeleteCat === cat.id ? (
                          <>
                            <button
                              onClick={() => handleDeleteCategory(cat.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-destructive/10 text-destructive border border-destructive/30 rounded-sm font-mono text-xs uppercase hover:bg-destructive/20 transition-colors"
                            >
                              <Trash2 className="w-3 h-3" /> Confirm
                            </button>
                            <button
                              onClick={() => setConfirmDeleteCat(null)}
                              className="px-3 py-1.5 border border-border rounded-sm font-mono text-xs uppercase hover:border-foreground/30 transition-colors"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => { setEditCat(cat); setCatForm({ name: cat.name, slug: cat.slug, description: cat.description }); setCatAutoSlug(false); }}
                              className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                              title="Edit"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setConfirmDeleteCat(cat.id)}
                              className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================== CONTACT TAB ===================== */}
        {tab === "contact" && (
          <div className="space-y-8">

            {/* ══════════════════════════════════════════════════════
                CONTACT PAGE CONTENT EDITOR
            ══════════════════════════════════════════════════════ */}

            {/* ── Hero Text ── */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-sm p-6 space-y-4">
              <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" /> Hero Section
              </h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Badge Text</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={contactContent.hero.badge}
                    onChange={e => setContactContent(c => ({ ...c, hero: { ...c.hero, badge: e.target.value } }))}
                    placeholder="24/7 Protocol Support Active"
                  />
                </div>
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Headline</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={contactContent.hero.headline}
                    onChange={e => setContactContent(c => ({ ...c, hero: { ...c.hero, headline: e.target.value } }))}
                    placeholder="CONTACT MISSION CONTROL"
                  />
                  <p className="font-mono text-[10px] text-muted-foreground mt-1">Last word is highlighted in accent colour</p>
                </div>
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Subheading</label>
                  <textarea
                    rows={2}
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors resize-none"
                    value={contactContent.hero.subheading}
                    onChange={e => setContactContent(c => ({ ...c, hero: { ...c.hero, subheading: e.target.value } }))}
                    placeholder="Whether you're building a workstation..."
                  />
                </div>
              </div>
            </motion.div>

            {/* ── Card Labels ── */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 }} className="bg-card border border-border rounded-sm p-6 space-y-4">
              <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" /> Contact Card Labels
              </h3>
              <p className="font-mono text-xs text-muted-foreground">Labels shown above the email, phone and address values.</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {([
                  { key: "emailLabel",   label: "Email Card Label",   placeholder: "TRANSMISSION" },
                  { key: "phoneLabel",   label: "Phone Card Label",   placeholder: "DIRECT LINE" },
                  { key: "addressLabel", label: "Address Card Label", placeholder: "COORDINATES" },
                ] as const).map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">{label}</label>
                    <input
                      className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                      value={contactContent.cardLabels[key]}
                      onChange={e => setContactContent(c => ({ ...c, cardLabels: { ...c.cardLabels, [key]: e.target.value } }))}
                      placeholder={placeholder}
                    />
                  </div>
                ))}
              </div>
            </motion.div>

            {/* ── Form Content ── */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="bg-card border border-border rounded-sm p-6 space-y-4">
              <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" /> Ticket Form
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {([
                  { key: "title",              label: "Form Title",                 placeholder: "Open a Ticket" },
                  { key: "submitText",         label: "Submit Button Text",         placeholder: "Transmit Message" },
                  { key: "nameLabel",          label: "Name Field Label",           placeholder: "Operator Name" },
                  { key: "namePlaceholder",    label: "Name Placeholder",           placeholder: "Your full name" },
                  { key: "emailLabel",         label: "Email Field Label",          placeholder: "Secure Channel" },
                  { key: "emailPlaceholder",   label: "Email Placeholder",          placeholder: "your@email.com" },
                  { key: "missionLabel",       label: "Category Field Label",       placeholder: "Mission Type" },
                  { key: "missionPlaceholder", label: "Category Placeholder",       placeholder: "Select a category..." },
                  { key: "messageLabel",       label: "Message Field Label",        placeholder: "Message Payload" },
                  { key: "messagePlaceholder", label: "Message Placeholder",        placeholder: "Describe your requirements..." },
                ] as const).map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">{label}</label>
                    <input
                      className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                      value={contactContent.form[key]}
                      onChange={e => setContactContent(c => ({ ...c, form: { ...c.form, [key]: e.target.value } }))}
                      placeholder={placeholder}
                    />
                  </div>
                ))}
              </div>

              {/* Dropdown reasons */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Category Options (Dropdown)</label>
                  <button
                    type="button"
                    onClick={() => setContactContent(c => ({ ...c, form: { ...c.form, reasons: [...c.form.reasons, "New Option"] } }))}
                    className="text-xs font-mono px-3 py-1 border border-primary/30 text-primary hover:bg-primary/10 rounded-sm transition-colors"
                  >
                    + Add Option
                  </button>
                </div>
                <div className="space-y-2">
                  {contactContent.form.reasons.map((reason, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground w-5 shrink-0">{idx + 1}.</span>
                      <input
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                        value={reason}
                        onChange={e => {
                          const updated = [...contactContent.form.reasons];
                          updated[idx] = e.target.value;
                          setContactContent(c => ({ ...c, form: { ...c.form, reasons: updated } }));
                        }}
                      />
                      <button
                        type="button"
                        disabled={contactContent.form.reasons.length <= 1}
                        onClick={() => {
                          const updated = contactContent.form.reasons.filter((_, i) => i !== idx);
                          setContactContent(c => ({ ...c, form: { ...c.form, reasons: updated } }));
                        }}
                        className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 text-sm font-mono px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* ── SLA Guarantees ── */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.07 }} className="bg-card border border-border rounded-sm p-6 space-y-4">
              <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                <Cpu className="w-4 h-4 text-primary" /> SLA Guarantees Block
              </h3>
              <div>
                <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Block Title</label>
                <input
                  className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                  value={contactContent.sla.title}
                  onChange={e => setContactContent(c => ({ ...c, sla: { ...c.sla, title: e.target.value } }))}
                  placeholder="SLA Guarantees"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Bullet Points</label>
                  <button
                    type="button"
                    onClick={() => setContactContent(c => ({ ...c, sla: { ...c.sla, items: [...c.sla.items, "New guarantee"] } }))}
                    className="text-xs font-mono px-3 py-1 border border-primary/30 text-primary hover:bg-primary/10 rounded-sm transition-colors"
                  >
                    + Add Item
                  </button>
                </div>
                <div className="space-y-2">
                  {contactContent.sla.items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-xs font-mono text-muted-foreground w-5 shrink-0">•</span>
                      <input
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                        value={item}
                        onChange={e => {
                          const updated = [...contactContent.sla.items];
                          updated[idx] = e.target.value;
                          setContactContent(c => ({ ...c, sla: { ...c.sla, items: updated } }));
                        }}
                      />
                      <button
                        type="button"
                        disabled={contactContent.sla.items.length <= 1}
                        onClick={() => {
                          const updated = contactContent.sla.items.filter((_, i) => i !== idx);
                          setContactContent(c => ({ ...c, sla: { ...c.sla, items: updated } }));
                        }}
                        className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 text-sm font-mono px-2"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* ── Secure Comms + Catalog Link ── */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.09 }} className="bg-card border border-border rounded-sm p-6 space-y-4">
              <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" /> Secure Comms Block & Catalog Link
              </h3>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Block Title</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={contactContent.secure.title}
                    onChange={e => setContactContent(c => ({ ...c, secure: { ...c.secure, title: e.target.value } }))}
                    placeholder="Secure Comms"
                  />
                </div>
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Body Text</label>
                  <textarea
                    rows={3}
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors resize-none"
                    value={contactContent.secure.body}
                    onChange={e => setContactContent(c => ({ ...c, secure: { ...c.secure, body: e.target.value } }))}
                    placeholder="All transmissions are encrypted..."
                  />
                </div>
                <div>
                  <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Catalog Link Text</label>
                  <input
                    className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                    value={contactContent.catalogLinkText}
                    onChange={e => setContactContent(c => ({ ...c, catalogLinkText: e.target.value }))}
                    placeholder="Browse Hardware Catalog →"
                  />
                </div>
              </div>
            </motion.div>

            {/* ── Save Contact Content ── */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (!confirm("Reset all contact page text to factory defaults?")) return;
                  const def = structuredClone(DEFAULT_CONTACT_CONTENT);
                  setContactContent(def);
                  saveContactContent(def);
                  toast({ title: "Reset to defaults", description: "Contact page content restored." });
                }}
                className="text-xs font-mono text-muted-foreground hover:text-destructive border border-border/30 hover:border-destructive/40 px-4 py-2 rounded-md transition-colors"
              >
                Reset to Defaults
              </button>
              <button
                onClick={() => {
                  saveContactContent(contactContent);
                  toast({ title: "Contact content saved", description: "Changes are live on the Contact page." });
                }}
                className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-mono text-sm uppercase tracking-widest hover:bg-primary/90 rounded-sm transition-colors"
              >
                <Save className="w-4 h-4" /> Save Contact Content
              </button>
            </motion.div>

            <div className="border-t border-border/40 pt-2" />

            {contactLoading ? (
              <div className="flex items-center gap-3 py-12 justify-center text-muted-foreground font-mono text-sm">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading contact settings…
              </div>
            ) : (
              <>
                {/* ── Display Info ── */}
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-sm p-6">
                  <h3 className="font-heading font-bold uppercase text-sm tracking-widest mb-5 flex items-center gap-2">
                    <Mail className="w-4 h-4 text-primary" /> Contact Display Info
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { key: "email",      label: "Transmission Email",  placeholder: "ops@axiomcraft.systems" },
                      { key: "emailSub",   label: "Email Sub-text",      placeholder: "Response within 4 hours" },
                      { key: "phone",      label: "Direct Line",         placeholder: "+1 (800) AXIOM-00" },
                      { key: "phoneSub",   label: "Phone Sub-text",      placeholder: "Mon–Fri, 08:00–22:00 UTC" },
                      { key: "address",    label: "Coordinates",         placeholder: "Austin, TX 78701" },
                      { key: "addressSub", label: "Address Sub-text",    placeholder: "Hardware Innovation District" },
                    ].map(({ key, label, placeholder }) => (
                      <div key={key}>
                        <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">{label}</label>
                        <input
                          type="text"
                          value={contactForm[key as keyof typeof contactForm]}
                          onChange={(e) => setContactForm((f) => ({ ...f, [key]: e.target.value }))}
                          placeholder={placeholder}
                          className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors"
                        />
                      </div>
                    ))}
                  </div>
                </motion.div>

                {/* ── SMTP / Email Delivery ── */}
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="bg-card border border-border rounded-sm p-6">
                  <h3 className="font-heading font-bold uppercase text-sm tracking-widest mb-1 flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-primary" /> Email Delivery (SMTP)
                  </h3>
                  <p className="font-mono text-xs text-muted-foreground mb-5">
                    Configure SMTP to receive transmissions at both your email and direct line simultaneously.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">SMTP Host</label>
                      <input type="text" value={contactForm.smtpHost} onChange={(e) => setContactForm((f) => ({ ...f, smtpHost: e.target.value }))} placeholder="smtp.gmail.com" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">SMTP Port</label>
                      <input type="text" value={contactForm.smtpPort} onChange={(e) => setContactForm((f) => ({ ...f, smtpPort: e.target.value }))} placeholder="587" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">SMTP Username</label>
                      <input type="text" value={contactForm.smtpUser} onChange={(e) => setContactForm((f) => ({ ...f, smtpUser: e.target.value }))} placeholder="your@email.com" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">SMTP Password</label>
                      <div className="relative">
                        <input type={showSmtpPass ? "text" : "password"} value={contactForm.smtpPass} onChange={(e) => setContactForm((f) => ({ ...f, smtpPass: e.target.value }))} placeholder="App password / secret" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 pr-10 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                        <button type="button" onClick={() => setShowSmtpPass((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                          {showSmtpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">From Address</label>
                      <input type="email" value={contactForm.smtpFrom} onChange={(e) => setContactForm((f) => ({ ...f, smtpFrom: e.target.value }))} placeholder="noreply@axiomcraft.systems" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1.5">Direct Line Email</label>
                      <input type="email" value={contactForm.directLineEmail} onChange={(e) => setContactForm((f) => ({ ...f, directLineEmail: e.target.value }))} placeholder="5551234567@txt.att.net" className="w-full bg-background border border-border rounded-sm px-3 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary transition-colors" />
                      <p className="font-mono text-[10px] text-muted-foreground mt-1">Email-to-SMS gateway for your carrier (e.g. number@vtext.com)</p>
                    </div>
                  </div>
                </motion.div>

                {/* ── Save Button ── */}
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="flex justify-end">
                  <button
                    onClick={handleContactSave}
                    disabled={contactSaving}
                    className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-mono text-sm uppercase tracking-widest hover:bg-primary/90 disabled:opacity-50 rounded-sm transition-colors"
                  >
                    {contactSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {contactSaving ? "Saving…" : "Save Settings"}
                  </button>
                </motion.div>

                {/* ── Local Support Tickets (offline) ── */}
                {localTickets.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="bg-card border border-border rounded-sm p-6">
                    <div className="flex items-center justify-between mb-5">
                      <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                        <Inbox className="w-4 h-4 text-primary" /> Support Tickets
                        <span className="ml-2 px-2 py-0.5 bg-primary/10 text-primary border border-primary/20 rounded-sm font-mono text-[10px]">{localTickets.length}</span>
                      </h3>
                      <button
                        onClick={() => {
                          try { const raw = localStorage.getItem("axiom_support_tickets"); setLocalTickets(raw ? JSON.parse(raw) : []); } catch { setLocalTickets([]); }
                        }}
                        className="font-mono text-xs text-muted-foreground hover:text-primary transition-colors"
                      >
                        Refresh
                      </button>
                    </div>
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {[...localTickets].reverse().map((tkt) => (
                        <div key={tkt.id} className="border border-border rounded-sm overflow-hidden">
                          <button
                            className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                            onClick={() => setExpandedTicket(expandedTicket === tkt.id ? null : tkt.id)}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-7 h-7 rounded-sm bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                                <User className="w-3.5 h-3.5 text-primary" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-mono text-xs text-primary font-bold">{tkt.id}</p>
                                <p className="font-mono text-[10px] text-muted-foreground truncate">{tkt.name} · {tkt.reason}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 ml-4">
                              <span className="font-mono text-[10px] text-muted-foreground hidden sm:block">
                                {new Date(tkt.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                              </span>
                              <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${expandedTicket === tkt.id ? "rotate-180" : ""}`} />
                            </div>
                          </button>
                          {expandedTicket === tkt.id && (
                            <div className="px-4 pb-4 border-t border-border bg-background/50">
                              <p className="font-mono text-[10px] text-muted-foreground mt-3 mb-1 uppercase tracking-widest">Message</p>
                              <p className="font-mono text-sm text-foreground leading-relaxed">{tkt.message}</p>
                              <a href={`mailto:${tkt.email}`} className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 border border-primary/30 text-primary font-mono text-[10px] uppercase hover:bg-primary/10 transition-colors rounded-sm">
                                <Mail className="w-3 h-3" /> Reply to {tkt.email}
                              </a>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* ── Inbox ── */}
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="bg-card border border-border rounded-sm p-6">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="font-heading font-bold uppercase text-sm tracking-widest flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-primary" /> Transmission Inbox
                      <span className="ml-2 px-2 py-0.5 bg-primary/10 text-primary border border-primary/20 rounded-sm font-mono text-[10px]">{contactMessages.length}</span>
                    </h3>
                    <button onClick={fetchContactMessages} disabled={messagesLoading} className="font-mono text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                      {messagesLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : null} Refresh
                    </button>
                  </div>

                  {messagesLoading ? (
                    <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground font-mono text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading…
                    </div>
                  ) : contactMessages.length === 0 ? (
                    <div className="py-12 text-center">
                      <Inbox className="w-8 h-8 text-muted-foreground/40 mx-auto mb-3" />
                      <p className="font-mono text-xs text-muted-foreground">No transmissions received yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {[...contactMessages].reverse().map((msg) => (
                        <div key={msg.id} className="border border-border rounded-sm overflow-hidden">
                          <button
                            className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                            onClick={() => setExpandedMessage(expandedMessage === msg.id ? null : msg.id)}
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <div className="w-8 h-8 rounded-sm bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                                <User className="w-4 h-4 text-primary" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-mono text-sm text-foreground truncate">{msg.name}</p>
                                <p className="font-mono text-xs text-muted-foreground truncate">{msg.email} · {msg.reason}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 ml-4">
                              <span className="font-mono text-[10px] text-muted-foreground hidden sm:block">
                                {new Date(msg.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                              </span>
                              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${expandedMessage === msg.id ? "rotate-180" : ""}`} />
                            </div>
                          </button>
                          {expandedMessage === msg.id && (
                            <div className="px-4 pb-4 border-t border-border bg-background/50">
                              <p className="font-mono text-xs text-muted-foreground mt-3 mb-1 uppercase tracking-widest">Message Payload</p>
                              <p className="font-mono text-sm text-foreground whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                              <a href={`mailto:${msg.email}`} className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 border border-primary/30 text-primary font-mono text-xs uppercase hover:bg-primary/10 transition-colors rounded-sm">
                                <Mail className="w-3.5 h-3.5" /> Reply
                              </a>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </div>
        )}

        {/* ===================== BENEFITS TAB ===================== */}
        {tab === "benefits" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <Star className="w-5 h-5 text-primary" /> Customer Benefits
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Control loyalty tier visibility and discount/threshold values.</p>
              </div>
              <button
                onClick={handleBenefitsSave}
                disabled={benefitsSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all disabled:opacity-50"
              >
                {benefitsSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            {benefitsLoading ? (
              <div className="flex items-center justify-center h-40 text-muted-foreground">
                <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
              </div>
            ) : (
              <div className="space-y-6">
                {/* Visibility toggle */}
                <div className="bg-card border border-border rounded-sm p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-mono font-bold uppercase tracking-wide text-sm">Operator Tier Benefits section</p>
                      <p className="text-muted-foreground text-xs mt-1">When hidden, the Tier Benefits block will not appear on the Account page for any customer.</p>
                    </div>
                    <button
                      onClick={() => setBenefitsForm((f) => ({ ...f, tierBenefitsVisible: !f.tierBenefitsVisible }))}
                      className={`flex items-center gap-2 px-4 py-2 rounded-sm font-mono text-xs uppercase font-bold border transition-all ${benefitsForm.tierBenefitsVisible ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground"}`}
                    >
                      {benefitsForm.tierBenefitsVisible ? <><Eye className="w-4 h-4" /> Visible</> : <><EyeOff className="w-4 h-4" /> Hidden</>}
                    </button>
                  </div>
                </div>

                {/* Tier cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {([
                    { key: "bronze",   label: "Bronze",   color: "#CD7F32", discountKey: "bronzeDiscount",   nextKey: "bronzeNext",   hasNext: true  },
                    { key: "silver",   label: "Silver",   color: "#C0C0C0", discountKey: "silverDiscount",   nextKey: "silverNext",   hasNext: true  },
                    { key: "gold",     label: "Gold",     color: "#FFD700", discountKey: "goldDiscount",     nextKey: "goldNext",     hasNext: true  },
                    { key: "platinum", label: "Platinum", color: "#00F0FF", discountKey: "platinumDiscount", nextKey: null,           hasNext: false },
                  ] as const).map(({ key, label, color, discountKey, nextKey, hasNext }) => (
                    <div key={key} className="bg-card border border-border rounded-sm p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                        <span className="font-mono font-bold uppercase tracking-widest text-sm">{label}</span>
                      </div>
                      <div className={`grid gap-4 ${hasNext ? "grid-cols-2" : "grid-cols-1"}`}>
                        <div>
                          <label className="block font-mono text-xs text-muted-foreground uppercase tracking-wide mb-1">Discount %</label>
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={benefitsForm[discountKey]}
                            onChange={(e) => setBenefitsForm((f) => ({ ...f, [discountKey]: Number(e.target.value) }))}
                            className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                          />
                        </div>
                        {hasNext && nextKey && (
                          <div>
                            <label className="block font-mono text-xs text-muted-foreground uppercase tracking-wide mb-1">Spend to upgrade ($)</label>
                            <input
                              type="number"
                              min={0}
                              value={benefitsForm[nextKey]}
                              onChange={(e) => setBenefitsForm((f) => ({ ...f, [nextKey]: Number(e.target.value) }))}
                              className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                            />
                          </div>
                        )}
                        {!hasNext && (
                          <div className="flex items-end pb-2">
                            <p className="font-mono text-xs text-muted-foreground italic">Max tier — no spend threshold.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ===================== SLANG TAB ===================== */}
        {tab === "slang" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <BookType className="w-5 h-5 text-primary" /> Smart Search Slang
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Map slang terms to product names for search expansion.</p>
              </div>
            </div>
            <div className="bg-card border border-border rounded-sm p-5 mb-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Slang term</label>
                  <input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. gpu for gaming" value={slangForm.term} onChange={e => setSlangForm(f => ({ ...f, term: e.target.value }))} />
                </div>
                <div>
                  <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Maps to (comma-separated terms)</label>
                  <input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. RTX, GeForce, graphics card" value={slangForm.mapsTo} onChange={e => setSlangForm(f => ({ ...f, mapsTo: e.target.value }))} />
                </div>
              </div>
              <button onClick={handleSlangAdd} disabled={slangSaving} className="flex items-center gap-2 px-5 py-2 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all disabled:opacity-50">
                {slangSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add Term
              </button>
            </div>
            {slangLoading ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…</div>
            ) : (
              <div className="space-y-2">
                {slangTerms.length === 0 && <p className="font-mono text-sm text-muted-foreground">No slang terms configured yet.</p>}
                {slangTerms.map(t => (
                  <div key={t.id} className="flex items-center gap-3 bg-card border border-border rounded-sm px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-sm font-bold text-foreground">{t.term}</p>
                      <p className="font-mono text-xs text-muted-foreground">→ {t.mapsTo}</p>
                    </div>
                    <button onClick={() => handleSlangDelete(t.id)} className="text-muted-foreground hover:text-destructive transition-colors p-1.5"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ===================== BUNDLES TAB ===================== */}
        {tab === "bundles" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-primary" /> Creator / Student Bundles
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Create curated hardware bundles with discounts.</p>
              </div>
              <button onClick={() => setBundleFormMode(bundleFormMode === "add" ? "none" : "add")} className="flex items-center gap-2 px-4 py-2 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all">
                <Plus className="w-4 h-4" /> New Bundle
              </button>
            </div>
            <AnimatePresence>
              {bundleFormMode === "add" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-6">
                  <div className="bg-card border border-border rounded-sm p-5 space-y-4">
                    <h3 className="font-mono font-bold uppercase text-sm tracking-wide">New Bundle</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { label: "Bundle Name", key: "name", placeholder: "e.g. Creator Pro Pack" },
                        { label: "URL Slug", key: "slug", placeholder: "creator-pro-pack" },
                        { label: "Badge Text", key: "badgeText", placeholder: "e.g. SAVE 15%" },
                        { label: "Discount %", key: "discountPct", placeholder: "15" },
                        { label: "Image URL", key: "imageUrl", placeholder: "https://..." },
                      ].map(({ label, key, placeholder }) => (
                        <div key={key}>
                          <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">{label}</label>
                          <input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder={placeholder} value={(bundleForm as any)[key]} onChange={e => setBundleForm(f => ({ ...f, [key]: e.target.value }))} />
                        </div>
                      ))}
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Description</label>
                      <textarea className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary resize-none" rows={2} value={bundleForm.description} onChange={e => setBundleForm(f => ({ ...f, description: e.target.value }))} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="font-mono text-xs uppercase text-muted-foreground">Bundle Items (Product IDs)</label>
                        <button type="button" onClick={() => setBundleForm(f => ({ ...f, items: [...f.items, { productId: "", quantity: "1" }] }))} className="font-mono text-xs text-primary hover:underline flex items-center gap-1"><Plus className="w-3 h-3" /> Add row</button>
                      </div>
                      {bundleForm.items.map((item, i) => (
                        <div key={i} className="flex gap-2 mb-2">
                          <input className="flex-1 bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="Product ID" type="number" value={item.productId} onChange={e => setBundleForm(f => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, productId: e.target.value } : it) }))} />
                          <input className="w-20 bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="Qty" type="number" min="1" value={item.quantity} onChange={e => setBundleForm(f => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, quantity: e.target.value } : it) }))} />
                          <button type="button" onClick={() => setBundleForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }))} className="p-2 text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-3">
                      <button onClick={handleBundleAdd} disabled={bundleSaving} className="flex items-center gap-2 px-5 py-2 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 disabled:opacity-50">
                        {bundleSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Create Bundle
                      </button>
                      <button onClick={() => setBundleFormMode("none")} className="px-4 py-2 border border-border font-mono text-sm text-muted-foreground rounded-sm hover:text-foreground">Cancel</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {bundlesLoading ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…</div>
            ) : (
              <div className="space-y-3">
                {bundles.length === 0 && <p className="font-mono text-sm text-muted-foreground">No bundles created yet.</p>}
                {bundles.map(b => (
                  <div key={b.id} className={`bg-card border rounded-sm px-4 py-4 flex items-center gap-4 ${b.active ? "border-border" : "border-border/40 opacity-60"}`}>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono font-bold text-sm">{b.name} <span className="font-normal text-muted-foreground">/{b.slug}</span></p>
                      <p className="font-mono text-xs text-muted-foreground">{b.discountPct}% off · {b.items?.length || 0} products · {b.badgeText}</p>
                    </div>
                    <button onClick={() => handleBundleToggle(b)} className={`px-3 py-1.5 font-mono text-xs uppercase rounded-sm border transition-colors ${b.active ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground"}`}>
                      {b.active ? "Active" : "Inactive"}
                    </button>
                    <button onClick={() => handleBundleDelete(b.id)} className="text-muted-foreground hover:text-destructive p-1.5"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ===================== COMPAT TAB ===================== */}
        {tab === "compat" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-primary" /> Compatibility Games
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Configure games for the "Will it Run?" checker on product pages.</p>
              </div>
              <button onClick={() => setCompatFormMode(compatFormMode === "add" ? "none" : "add")} className="flex items-center gap-2 px-4 py-2 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all">
                <Plus className="w-4 h-4" /> Add Game
              </button>
            </div>
            <AnimatePresence>
              {compatFormMode === "add" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-6">
                  <div className="bg-card border border-border rounded-sm p-5 space-y-4">
                    <h3 className="font-mono font-bold uppercase text-sm">New Game</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Game Name</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. Cyberpunk 2077" value={compatForm.name} onChange={e => setCompatForm(f => ({ ...f, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-") }))} /></div>
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Slug</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" value={compatForm.slug} onChange={e => setCompatForm(f => ({ ...f, slug: e.target.value }))} /></div>
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Category (applies to)</label><select className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" value={compatForm.categorySlug} onChange={e => setCompatForm(f => ({ ...f, categorySlug: e.target.value }))}>
                        {CATEGORIES.map(c => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                      </select></div>
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Spec field to compare</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. VRAM" value={compatForm.specField} onChange={e => setCompatForm(f => ({ ...f, specField: e.target.value }))} /></div>
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Minimum spec</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. 8 GB" value={compatForm.minSpec} onChange={e => setCompatForm(f => ({ ...f, minSpec: e.target.value }))} /></div>
                      <div><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Recommended spec</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="e.g. 16 GB" value={compatForm.recSpec} onChange={e => setCompatForm(f => ({ ...f, recSpec: e.target.value }))} /></div>
                      <div className="sm:col-span-2"><label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Image URL (optional)</label><input className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary" placeholder="https://..." value={compatForm.imageUrl} onChange={e => setCompatForm(f => ({ ...f, imageUrl: e.target.value }))} /></div>
                    </div>
                    <div className="flex gap-3">
                      <button onClick={handleCompatAdd} disabled={compatSaving} className="flex items-center gap-2 px-5 py-2 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 disabled:opacity-50">
                        {compatSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Add Game
                      </button>
                      <button onClick={() => setCompatFormMode("none")} className="px-4 py-2 border border-border font-mono text-sm text-muted-foreground rounded-sm hover:text-foreground">Cancel</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {compatLoading ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…</div>
            ) : (
              <div className="space-y-3">
                {compatGames.length === 0 && <p className="font-mono text-sm text-muted-foreground">No games configured yet.</p>}
                {compatGames.map(g => (
                  <div key={g.id} className={`bg-card border rounded-sm px-4 py-4 flex items-center gap-4 ${g.active ? "border-border" : "border-border/40 opacity-60"}`}>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono font-bold text-sm">{g.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{g.categorySlug} · {g.specField}: min {g.minSpec} / rec {g.recSpec}</p>
                    </div>
                    <button onClick={() => handleCompatToggle(g)} className={`px-3 py-1.5 font-mono text-xs uppercase rounded-sm border transition-colors ${g.active ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground"}`}>
                      {g.active ? "Active" : "Inactive"}
                    </button>
                    <button onClick={() => handleCompatDelete(g.id)} className="text-muted-foreground hover:text-destructive p-1.5"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ===================== COD ESCROW TAB ===================== */}
        {tab === "cod" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-primary" /> Cash-on-Delivery Escrow
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Set a commitment fee for high-value CoD orders to prevent fraud.</p>
              </div>
              <button onClick={handleCodSave} disabled={codSaving} className="flex items-center gap-2 px-5 py-2.5 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all disabled:opacity-50">
                {codSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Settings
              </button>
            </div>
            {codLoading ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…</div>
            ) : (
              <div className="space-y-5 max-w-lg">
                <div className="bg-card border border-border rounded-sm p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-mono font-bold uppercase tracking-wide text-sm">CoD Escrow Enabled</p>
                      <p className="text-muted-foreground text-xs mt-1">When enabled, high-value CoD orders will require a digital commitment fee.</p>
                    </div>
                    <button
                      onClick={() => setCodSettings(s => ({ ...s, enabled: !s.enabled }))}
                      className={`flex items-center gap-2 px-4 py-2 rounded-sm font-mono text-xs uppercase font-bold border transition-all ${codSettings.enabled ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground"}`}
                    >
                      {codSettings.enabled ? <><Eye className="w-4 h-4" /> Enabled</> : <><EyeOff className="w-4 h-4" /> Disabled</>}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">High-value threshold ($)</label>
                      <input
                        type="number"
                        min="0"
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                        value={codSettings.highValueThreshold}
                        onChange={e => setCodSettings(s => ({ ...s, highValueThreshold: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Commitment fee (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                        value={codSettings.commitmentFeePct}
                        onChange={e => setCodSettings(s => ({ ...s, commitmentFeePct: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>
                  {codSettings.enabled && (
                    <div className="border border-amber-400/30 bg-amber-400/5 rounded-sm p-3 font-mono text-xs text-muted-foreground">
                      Orders delivered via CoD above ${codSettings.highValueThreshold.toLocaleString()} will display a {codSettings.commitmentFeePct}% refundable commitment fee at checkout.
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ===================== RESOURCE LOGISTICS TAB ===================== */}
        {tab === "logistics" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase tracking-wide flex items-center gap-2">
                  <Truck className="w-5 h-5 text-primary" /> Resource Logistics
                </h2>
                <p className="text-muted-foreground text-sm mt-1 font-mono">Configure delivery costs, taxation, and fulfillment channel naming.</p>
              </div>
              <button
                onClick={handleLogisticsSave}
                disabled={logisticsSaving}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-black font-mono text-sm uppercase font-bold rounded-sm hover:bg-primary/90 transition-all disabled:opacity-50"
              >
                {logisticsSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Config
              </button>
            </div>

            {logisticsError && (
              <div className="mb-5 flex items-center gap-3 px-4 py-3 border border-destructive/60 bg-destructive/10 rounded-sm font-mono text-sm text-destructive">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {logisticsError}
              </div>
            )}

            <div className="space-y-5 max-w-xl">

              {/* ── Delivery Fee ── */}
              <div className="bg-card border border-border rounded-sm p-5 space-y-3">
                <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-primary" /> Global Delivery Fee
                </p>
                <p className="text-muted-foreground text-xs">Base cost applied to all delivery orders at checkout.</p>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-muted-foreground text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-full bg-background border border-border rounded-sm pl-7 pr-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                    value={logistics.deliveryFee}
                    onChange={e => setLogistics(l => ({ ...l, deliveryFee: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              </div>

              {/* ── Free Delivery Threshold ── */}
              <div className="bg-card border border-border rounded-sm p-5 space-y-3">
                <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" /> Free Delivery Threshold
                </p>
                <p className="text-muted-foreground text-xs">
                  When a customer's subtotal meets or exceeds this amount, delivery becomes free. Set to 0 to disable.
                </p>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-muted-foreground text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0 = disabled"
                    className="w-full bg-background border border-border rounded-sm pl-7 pr-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                    value={logistics.freeDeliveryThreshold}
                    onChange={e => setLogistics(l => ({ ...l, freeDeliveryThreshold: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
                {logistics.freeDeliveryThreshold > 0 && (
                  <p className="font-mono text-[10px] text-primary/70">
                    Orders ≥ ${logistics.freeDeliveryThreshold.toLocaleString()} get free delivery.
                  </p>
                )}
              </div>

              {/* ── Bulk Discount ── */}
              <div className="bg-card border border-border rounded-sm p-5 space-y-3">
                <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                  <Tag className="w-4 h-4 text-primary" /> Bulk Discount
                </p>
                <p className="text-muted-foreground text-xs">
                  Automatically apply a percentage discount when a cart exceeds a set item count. Set discount to 0 to disable.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Item Threshold (&gt;)</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                      value={logistics.bulkDiscountThreshold}
                      onChange={e => setLogistics(l => ({ ...l, bulkDiscountThreshold: parseInt(e.target.value) || 5 }))}
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Discount (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="99"
                        step="0.5"
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 pr-7 font-mono text-sm focus:outline-none focus:border-primary"
                        value={logistics.bulkDiscountPercent}
                        onChange={e => setLogistics(l => ({ ...l, bulkDiscountPercent: parseFloat(e.target.value) || 0 }))}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-muted-foreground text-sm">%</span>
                    </div>
                  </div>
                </div>
                {logistics.bulkDiscountPercent > 0 && (
                  <p className="font-mono text-[10px] text-primary/70">
                    Carts with &gt;{logistics.bulkDiscountThreshold} items get {logistics.bulkDiscountPercent}% off subtotal.
                  </p>
                )}
              </div>

              {/* ── Taxation ── */}
              <div className="bg-card border border-border rounded-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                      <Percent className="w-4 h-4 text-primary" /> Taxation
                    </p>
                    <p className="text-muted-foreground text-xs mt-1">Enable or disable tax globally at checkout.</p>
                  </div>
                  <button
                    onClick={() => setLogistics(l => ({ ...l, taxEnabled: !l.taxEnabled }))}
                    className={`flex items-center gap-2 px-4 py-2 rounded-sm font-mono text-xs uppercase font-bold border transition-all ${
                      logistics.taxEnabled ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground"
                    }`}
                  >
                    {logistics.taxEnabled
                      ? <><ToggleRight className="w-4 h-4" /> Enabled</>
                      : <><ToggleLeft className="w-4 h-4" /> Disabled</>}
                  </button>
                </div>

                {logistics.taxEnabled && (
                  <div className="space-y-3 pt-1 border-t border-border/50">
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Tax Rate</label>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            min="0"
                            max={logistics.taxType === "percent" ? "99.99" : undefined}
                            step="0.01"
                            className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                            value={logistics.taxRate}
                            onChange={e => {
                              setLogisticsError("");
                              setLogistics(l => ({ ...l, taxRate: parseFloat(e.target.value) || 0 }));
                            }}
                          />
                        </div>
                        <div className="flex border border-border rounded-sm overflow-hidden shrink-0">
                          <button
                            onClick={() => setLogistics(l => ({ ...l, taxType: "fixed" }))}
                            className={`flex items-center gap-1 px-3 py-2 font-mono text-xs uppercase transition-colors ${
                              logistics.taxType === "fixed" ? "bg-primary text-black font-bold" : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Hash className="w-3 h-3" /> Fixed
                          </button>
                          <button
                            onClick={() => setLogistics(l => ({ ...l, taxType: "percent" }))}
                            className={`flex items-center gap-1 px-3 py-2 font-mono text-xs uppercase transition-colors border-l border-border ${
                              logistics.taxType === "percent" ? "bg-primary text-black font-bold" : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Percent className="w-3 h-3" /> %
                          </button>
                        </div>
                      </div>
                      <p className="font-mono text-[10px] text-muted-foreground mt-1.5">
                        {logistics.taxType === "fixed"
                          ? `A flat $${logistics.taxRate.toFixed(2)} tax added per order.`
                          : `${logistics.taxRate}% of subtotal added as tax.`}
                      </p>
                    </div>
                    {logistics.taxType === "percent" && logistics.taxRate >= 100 && (
                      <div className="flex items-center gap-2 px-3 py-2 border border-destructive/40 bg-destructive/10 rounded-sm font-mono text-xs text-destructive">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        [!] UNREASONABLE RESOURCE ALLOCATION DETECTED
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ── Fulfillment Labels ── */}
              <div className="bg-card border border-border rounded-sm p-5 space-y-4">
                <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                  <Truck className="w-4 h-4 text-primary" /> Fulfillment Channel Names
                </p>
                <p className="text-muted-foreground text-xs">Rename how delivery and pickup options appear at checkout.</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Delivery Label</label>
                    <input
                      type="text"
                      maxLength={32}
                      placeholder="Delivery"
                      className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                      value={logistics.deliveryLabel}
                      onChange={e => setLogistics(l => ({ ...l, deliveryLabel: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">Pick Up Label</label>
                    <input
                      type="text"
                      maxLength={32}
                      placeholder="Pick Up"
                      className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm focus:outline-none focus:border-primary"
                      value={logistics.pickupLabel}
                      onChange={e => setLogistics(l => ({ ...l, pickupLabel: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <div className="flex-1 flex flex-col items-center gap-1 py-2.5 border border-dashed border-border rounded-sm font-mono text-xs text-muted-foreground">
                    <Truck className="w-4 h-4" />
                    <span className="uppercase">{logistics.deliveryLabel || "Delivery"}</span>
                    <span className="text-[10px] opacity-60">+${logistics.deliveryFee}</span>
                  </div>
                  <div className="flex-1 flex flex-col items-center gap-1 py-2.5 border border-dashed border-border rounded-sm font-mono text-xs text-muted-foreground">
                    <Building2 className="w-4 h-4" />
                    <span className="uppercase">{logistics.pickupLabel || "Pick Up"}</span>
                    <span className="text-[10px] text-primary opacity-80">Free</span>
                  </div>
                </div>
              </div>

              {/* ── Mini-Cart Simulator ── */}
              {(() => {
                const SIM_ROWS: { subtotal: number; items: number }[] = [
                  { subtotal: 250, items: 3 },
                  { subtotal: 500, items: 4 },
                  { subtotal: 1000, items: 6 },
                  { subtotal: 2000, items: 9 },
                ];
                const threshold = logistics.freeDeliveryThreshold;
                const simCalc = (subtotal: number, items: number, method: "delivery" | "pickup") => {
                  const isBulk = logistics.bulkDiscountPercent > 0 && items > logistics.bulkDiscountThreshold;
                  const bulkDiscount = isBulk ? subtotal * (logistics.bulkDiscountPercent / 100) : 0;
                  const discounted = Math.max(0, subtotal - bulkDiscount);
                  const isFreeDelivery = threshold > 0 && discounted >= threshold;
                  const fee = method === "delivery" && !isFreeDelivery ? logistics.deliveryFee : 0;
                  const base = discounted + fee;
                  const taxAmount = logistics.taxEnabled
                    ? logistics.taxType === "percent" ? base * (logistics.taxRate / 100) : logistics.taxRate
                    : 0;
                  return { bulkDiscount, discounted, fee, isFreeDelivery, isBulk, taxAmount, total: base + taxAmount };
                };
                return (
                  <div className="bg-card border border-primary/20 rounded-sm p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="font-mono font-bold uppercase tracking-wide text-sm flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-primary" /> Mini-Cart Simulator
                      </p>
                      <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">Live Preview</span>
                    </div>
                    <p className="text-muted-foreground text-xs">Simulates how your current settings apply to different order sizes. Updates in real-time — no save required.</p>

                    <div className="overflow-x-auto">
                      <table className="w-full font-mono text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left pb-2 text-muted-foreground uppercase tracking-wide font-normal">Subtotal</th>
                            <th className="text-right pb-2 text-muted-foreground uppercase tracking-wide font-normal">Items</th>
                            {logistics.bulkDiscountPercent > 0 && (
                              <th className="text-right pb-2 text-muted-foreground uppercase tracking-wide font-normal">Discount</th>
                            )}
                            <th className="text-right pb-2 text-muted-foreground uppercase tracking-wide font-normal">{logistics.deliveryLabel || "Delivery"}</th>
                            <th className="text-right pb-2 text-muted-foreground uppercase tracking-wide font-normal">Tax</th>
                            <th className="text-right pb-2 text-muted-foreground uppercase tracking-wide font-bold text-foreground">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {SIM_ROWS.map(({ subtotal, items }) => {
                            const d = simCalc(subtotal, items, "delivery");
                            return (
                              <tr key={subtotal} className="hover:bg-primary/5 transition-colors">
                                <td className="py-2 text-foreground font-bold">${subtotal.toLocaleString()}</td>
                                <td className="py-2 text-right text-muted-foreground">{items}</td>
                                {logistics.bulkDiscountPercent > 0 && (
                                  <td className="py-2 text-right">
                                    {d.isBulk
                                      ? <span className="text-green-400 font-bold">-${d.bulkDiscount.toFixed(2)}</span>
                                      : <span className="opacity-30">—</span>}
                                  </td>
                                )}
                                <td className="py-2 text-right">
                                  {d.isFreeDelivery
                                    ? <span className="text-primary font-bold">FREE</span>
                                    : <span className="text-muted-foreground">${d.fee.toFixed(2)}</span>}
                                </td>
                                <td className="py-2 text-right text-muted-foreground">
                                  {logistics.taxEnabled && d.taxAmount > 0
                                    ? `$${d.taxAmount.toFixed(2)}`
                                    : <span className="opacity-40">—</span>}
                                </td>
                                <td className="py-2 text-right font-bold">
                                  <motion.span
                                    key={`${logisticsPulseKey}-${subtotal}`}
                                    initial={{ color: "hsl(var(--primary))", textShadow: "0 0 12px hsl(var(--primary) / 0.9)" }}
                                    animate={{ color: "hsl(var(--primary))", textShadow: "0 0 0px transparent" }}
                                    transition={{ duration: 0.6 }}
                                  >
                                    ${d.total.toFixed(2)}
                                  </motion.span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <div className="bg-background/60 border border-border/60 rounded-sm px-3 py-2 space-y-0.5">
                        <p className="font-mono text-[10px] uppercase text-muted-foreground tracking-wide">{logistics.pickupLabel || "Pick Up"} ($1000)</p>
                        {(() => {
                          const p = simCalc(1000, 6, "pickup");
                          return (
                            <motion.p key={`pu-${logisticsPulseKey}`} className="font-mono text-sm font-bold text-foreground"
                              initial={{ color: "hsl(var(--primary))", textShadow: "0 0 10px hsl(var(--primary)/0.8)" }}
                              animate={{ color: "hsl(var(--foreground))", textShadow: "none" }}
                              transition={{ duration: 0.5 }}>
                              <span className="text-primary">${p.total.toFixed(2)}</span>
                            </motion.p>
                          );
                        })()}
                      </div>
                      <div className="bg-background/60 border border-border/60 rounded-sm px-3 py-2 space-y-0.5">
                        <p className="font-mono text-[10px] uppercase text-muted-foreground tracking-wide">Free delivery at</p>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {threshold > 0 ? <span className="text-primary">${threshold.toLocaleString()}+</span> : <span className="opacity-40">Off</span>}
                        </p>
                      </div>
                      <div className="bg-background/60 border border-border/60 rounded-sm px-3 py-2 space-y-0.5">
                        <p className="font-mono text-[10px] uppercase text-muted-foreground tracking-wide">Bulk discount at</p>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {logistics.bulkDiscountPercent > 0
                            ? <span className="text-primary">&gt;{logistics.bulkDiscountThreshold} items</span>
                            : <span className="opacity-40">Off</span>}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ── Schema note ── */}
              <div className="border border-border/40 bg-background/40 rounded-sm px-4 py-3 font-mono text-[10px] text-muted-foreground/60 leading-relaxed">
                Stored at <span className="text-primary/60">localStorage["axiom_logistics"]</span>.
                Supabase table: <span className="text-primary/60">logistics_config</span> (columns: delivery_fee, tax_enabled, tax_rate, tax_type, delivery_label, pickup_label, free_delivery_threshold, updated_at).
              </div>

            </div>
          </motion.div>
        )}

        {/* ===================== NEXUS DATA ROUTING TAB ===================== */}
        {tab === "nexus" && (
          <motion.div key="nexus" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-heading font-bold text-xl uppercase flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" /> NEXUS DATA ROUTING
                </h2>
                <p className="font-mono text-xs text-muted-foreground mt-1">
                  Control the catalog data source. Switch between the 151-item offline Local Core or a live Remote API with automatic fallback.
                </p>
              </div>
              <button
                onClick={() => {
                  ensureTitanCore();
                  const items = readTitanCore();
                  exportJSON(items, `axiom-titan-core-${Date.now()}.json`);
                  toast({ title: "CORE SCHEMA EXPORTED", description: `${items.length} items packaged as JSON.`, className: "bg-card border-primary" });
                }}
                className="flex items-center gap-2 px-4 py-2 border border-primary/40 text-primary font-mono text-xs uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm shrink-0"
              >
                <Download className="w-4 h-4" /> Download Core Schema
              </button>
            </div>

            {/* Mode Toggle */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-4">DATA SOURCE MODE</h3>
              <div className="flex items-center gap-6">
                {/* Local */}
                <button
                  onClick={() => {
                    const updated = { ...nexusCfg, mode: "local" as const };
                    setNexusCfg(updated);
                    saveNexusConfig(updated);
                    setNexusStatus("local");
                    toast({ title: "MODE: LOCAL CORE", description: "Serving 151-item offline database.", className: "bg-card border-primary" });
                  }}
                  className={`flex items-center gap-3 px-6 py-3 border rounded-sm font-mono text-sm uppercase tracking-widest transition-all ${nexusCfg.mode === "local" ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
                >
                  <span className={`w-3 h-3 rounded-full ${nexusCfg.mode === "local" ? "bg-primary" : "bg-muted"}`} />
                  LOCAL CORE
                </button>

                <span className="font-mono text-muted-foreground text-lg">⟷</span>

                {/* Remote */}
                <button
                  onClick={() => {
                    const updated = { ...nexusCfg, mode: "remote" as const };
                    setNexusCfg(updated);
                    saveNexusConfig(updated);
                    setNexusStatus("loading");
                    toast({ title: "MODE: REMOTE UPLINK", description: "Activate requires a valid primary endpoint URL.", className: "bg-card border-green-400/50" });
                  }}
                  className={`flex items-center gap-3 px-6 py-3 border rounded-sm font-mono text-sm uppercase tracking-widest transition-all ${nexusCfg.mode === "remote" ? "border-green-400 bg-green-400/10 text-green-400" : "border-border text-muted-foreground hover:border-green-400/40"}`}
                >
                  <span className={`w-3 h-3 rounded-full ${nexusCfg.mode === "remote" ? "bg-green-400 animate-pulse" : "bg-muted"}`} />
                  REMOTE UPLINK
                </button>
              </div>
            </div>

            {/* Remote Config Form */}
            <AnimatePresence>
              {nexusCfg.mode === "remote" && (
                <motion.div
                  key="remote-cfg"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-card border border-green-400/30 rounded-sm p-6 space-y-4">
                    <h3 className="font-mono text-xs uppercase tracking-widest text-green-400 mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" /> REMOTE UPLINK CONFIGURATION
                    </h3>

                    {/* Primary URL */}
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">PRIMARY ENDPOINT URL</label>
                      <input
                        type="url"
                        placeholder="https://api.example.com/products"
                        value={nexusCfg.primaryUrl}
                        onChange={e => setNexusCfg(c => ({ ...c, primaryUrl: e.target.value }))}
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                      />
                    </div>

                    {/* Fallback URL */}
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">FALLBACK API URL <span className="text-muted-foreground/50">(Secondary Endpoint Failsafe)</span></label>
                      <input
                        type="url"
                        placeholder="https://backup-api.example.com/products"
                        value={nexusCfg.fallbackUrl}
                        onChange={e => setNexusCfg(c => ({ ...c, fallbackUrl: e.target.value }))}
                        className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                      />
                    </div>

                    {/* Auth Token */}
                    <div>
                      <label className="block font-mono text-xs uppercase text-muted-foreground mb-1.5">AUTHORIZATION HEADER / BEARER TOKEN</label>
                      <div className="relative">
                        <input
                          type={nexusShowToken ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                          value={nexusCfg.authToken}
                          onChange={e => setNexusCfg(c => ({ ...c, authToken: e.target.value }))}
                          className="w-full bg-background border border-border rounded-sm px-3 py-2 pr-10 font-mono text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setNexusShowToken(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {nexusShowToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Save */}
                    <button
                      onClick={() => { saveNexusConfig(nexusCfg); toast({ title: "NEXUS CONFIG SAVED", description: "Remote uplink configuration persisted.", className: "bg-card border-primary" }); }}
                      className="px-4 py-2 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:bg-primary/90 transition-colors rounded-sm"
                    >
                      Save Remote Config
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Schema Mapper */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-4">DATA MAPPER — External Key → Axiom Internal Key</h3>
              <div className="space-y-3">
                {Object.entries(nexusCfg.schemaMap).map(([extKey, intKey], idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <input
                      type="text"
                      value={extKey}
                      placeholder="External key (e.g. productName)"
                      onChange={e => {
                        const entries = Object.entries(nexusCfg.schemaMap);
                        entries[idx][0] = e.target.value;
                        setNexusCfg(c => ({ ...c, schemaMap: Object.fromEntries(entries) }));
                      }}
                      className="flex-1 bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                    />
                    <span className="font-mono text-muted-foreground text-sm">→</span>
                    <input
                      type="text"
                      value={intKey}
                      placeholder="Internal key (e.g. name)"
                      onChange={e => {
                        const entries = Object.entries(nexusCfg.schemaMap);
                        entries[idx][1] = e.target.value;
                        setNexusCfg(c => ({ ...c, schemaMap: Object.fromEntries(entries) }));
                      }}
                      className="flex-1 bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                    />
                    <button
                      onClick={() => {
                        const entries = Object.entries(nexusCfg.schemaMap).filter((_, i) => i !== idx);
                        setNexusCfg(c => ({ ...c, schemaMap: Object.fromEntries(entries) }));
                      }}
                      className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-3 pt-1">
                  <button
                    onClick={() => setNexusCfg(c => ({ ...c, schemaMap: { ...c.schemaMap, "": "" } }))}
                    className="flex items-center gap-2 px-3 py-1.5 border border-border font-mono text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors rounded-sm"
                  >
                    <Plus className="w-3 h-3" /> Add Mapping
                  </button>
                  <button
                    onClick={() => { saveNexusConfig(nexusCfg); toast({ title: "SCHEMA MAP SAVED", className: "bg-card border-primary" }); }}
                    className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/30 text-primary font-mono text-xs hover:bg-primary/20 transition-colors rounded-sm"
                  >
                    <Save className="w-3 h-3" /> Save Map
                  </button>
                  <button
                    onClick={() => setNexusCfg(c => ({ ...c, schemaMap: DEFAULT_CONFIG.schemaMap }))}
                    className="px-3 py-1.5 border border-border font-mono text-xs text-muted-foreground hover:border-destructive hover:text-destructive transition-colors rounded-sm"
                  >
                    Reset to Default
                  </button>
                </div>
              </div>
            </div>

            {/* Ping + Response History */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-4">LIVE PING & RESPONSE MONITOR</h3>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {/* Ping button */}
                <button
                  disabled={nexusPinging || nexusCfg.mode !== "remote" || !nexusCfg.primaryUrl}
                  onClick={async () => {
                    setNexusPinging(true);
                    setNexusPingResult(null);
                    const start = performance.now();
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 3000);
                    try {
                      const headers: Record<string, string> = {};
                      if (nexusCfg.authToken) headers["Authorization"] = `Bearer ${nexusCfg.authToken}`;
                      await fetch(nexusCfg.primaryUrl, { signal: controller.signal, headers, method: "HEAD" });
                      const ms = Math.round(performance.now() - start);
                      addPing(ms);
                      setNexusPingResult({ ok: true, ms });
                      toast({ title: "CONNECTION ESTABLISHED", description: `Response in ${ms}ms`, className: "bg-card border-green-400/50" });
                    } catch {
                      const ms = Math.round(performance.now() - start);
                      addPing(ms);
                      setNexusPingResult({ ok: false, ms: null });
                      toast({ title: "UPLINK FAILED", description: "Could not reach the primary endpoint.", variant: "destructive" });
                    } finally {
                      clearTimeout(timer);
                      setNexusPinging(false);
                    }
                  }}
                  className={`flex items-center gap-2 px-5 py-2.5 border font-mono text-xs uppercase tracking-widest transition-all rounded-sm disabled:opacity-40 disabled:cursor-not-allowed ${nexusPinging ? "border-yellow-400 text-yellow-400 animate-pulse" : "border-primary text-primary hover:bg-primary/10"}`}
                >
                  {nexusPinging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                  {nexusPinging ? "PINGING..." : "PING UPLINK"}
                </button>

                {/* Result */}
                {nexusPingResult && (
                  <div className={`flex items-center gap-2 px-4 py-2.5 border rounded-sm font-mono text-xs ${nexusPingResult.ok ? "border-green-400/40 bg-green-400/5 text-green-400" : "border-destructive/40 bg-destructive/5 text-destructive"}`}>
                    <span className={`w-2 h-2 rounded-full ${nexusPingResult.ok ? "bg-green-400" : "bg-destructive"}`} />
                    {nexusPingResult.ok ? `CONNECTION ESTABLISHED — ${nexusPingResult.ms}ms` : "UPLINK FAILED"}
                  </div>
                )}

                {/* Ping sparkline */}
                {pingHistory.length > 0 && (
                  <div className="ml-auto">
                    <p className="font-mono text-[10px] uppercase text-muted-foreground mb-1">Last {pingHistory.length} Response Times</p>
                    <div className="flex items-end gap-1.5 h-8">
                      {pingHistory.map((ms, i) => {
                        const maxMs = Math.max(...pingHistory, 1);
                        const h = Math.max(4, Math.round((ms / maxMs) * 28));
                        return (
                          <div key={i} className="flex flex-col items-center gap-0.5">
                            <div
                              style={{ height: `${h}px` }}
                              className={`w-4 rounded-sm ${ms < 200 ? "bg-green-400" : ms < 1000 ? "bg-yellow-400" : "bg-destructive"}`}
                              title={`${ms}ms`}
                            />
                            <span className="font-mono text-[8px] text-muted-foreground">{ms}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {nexusCfg.mode !== "remote" && (
                <p className="font-mono text-xs text-muted-foreground mt-3">Enable REMOTE UPLINK mode and set a primary URL to use the ping feature.</p>
              )}
            </div>

            {/* Live Sync Toggle */}
            <div className="bg-card border border-border rounded-sm p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1">AUTO-POLLING SYNC</h3>
                  <p className="font-mono text-xs text-muted-foreground/60">
                    Silently re-fetches the remote API every 60 seconds to update stock. Only active in REMOTE UPLINK mode.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const updated = { ...nexusCfg, liveSyncEnabled: !nexusCfg.liveSyncEnabled };
                    setNexusCfg(updated);
                    saveNexusConfig(updated);
                    toast({
                      title: updated.liveSyncEnabled ? "LIVE SYNC ENABLED" : "LIVE SYNC DISABLED",
                      description: updated.liveSyncEnabled ? "Background sync every 60s." : "Sync paused.",
                      className: "bg-card border-primary",
                    });
                  }}
                  className={`flex items-center gap-3 px-5 py-2.5 border rounded-sm font-mono text-xs uppercase tracking-widest transition-all ${nexusCfg.liveSyncEnabled ? "border-green-400 bg-green-400/10 text-green-400" : "border-border text-muted-foreground hover:border-primary"}`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${nexusCfg.liveSyncEnabled ? "bg-green-400 animate-pulse" : "bg-muted-foreground/40"}`} />
                  {nexusCfg.liveSyncEnabled ? "SYNC: ACTIVE" : "SYNC: OFF"}
                </button>
              </div>
            </div>

            {/* Intelligent Data Sources */}
            <div className="bg-card border border-border rounded-sm p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary" /> INTELLIGENT DATA IMPORT
                  </h3>
                  <p className="font-mono text-[10px] text-muted-foreground/50 mt-1">
                    Add a URL or upload a file — the engine auto-detects whether it contains products, reviews, or both and merges into the correct store.
                  </p>
                </div>
                <button
                  onClick={() => setShowAddSrc(v => !v)}
                  className="flex items-center gap-2 px-3 py-1.5 border border-primary/40 text-primary font-mono text-xs uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm shrink-0"
                >
                  {showAddSrc ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                  {showAddSrc ? "Cancel" : "Add Source"}
                </button>
              </div>

              {/* Add Source Form */}
              <AnimatePresence>
                {showAddSrc && (
                  <motion.div
                    key="add-src"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="border border-primary/30 rounded-sm p-4 space-y-3 bg-primary/5">
                      <p className="font-mono text-xs text-primary uppercase tracking-widest">New Data Source</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1">Label</label>
                          <input
                            type="text"
                            placeholder="e.g. GPU Review Feed"
                            value={srcDraft.label}
                            onChange={e => setSrcDraft(d => ({ ...d, label: e.target.value }))}
                            className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1">Data Type</label>
                          <select
                            value={srcDraft.type}
                            onChange={e => setSrcDraft(d => ({ ...d, type: e.target.value as DataType }))}
                            className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:border-primary"
                          >
                            <option value="auto">AUTO-DETECT</option>
                            <option value="products">PRODUCTS</option>
                            <option value="reviews">REVIEWS</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1">Endpoint URL</label>
                        <input
                          type="url"
                          placeholder="https://api.example.com/data.json"
                          value={srcDraft.url}
                          onChange={e => setSrcDraft(d => ({ ...d, url: e.target.value }))}
                          className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase text-muted-foreground mb-1">Auth Token <span className="text-muted-foreground/40">(optional)</span></label>
                        <input
                          type="password"
                          autoComplete="new-password"
                          placeholder="Bearer token"
                          value={srcDraft.authToken}
                          onChange={e => setSrcDraft(d => ({ ...d, authToken: e.target.value }))}
                          className="w-full bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          disabled={!srcDraft.url && !srcDraft.label}
                          onClick={() => {
                            const src: NexusDataSource = {
                              id: `src_${Date.now()}`,
                              label: srcDraft.label || srcDraft.url,
                              type: srcDraft.type,
                              url: srcDraft.url,
                              authToken: srcDraft.authToken,
                              lastImportedAt: null,
                              lastImportCount: 0,
                              lastError: null,
                            };
                            const updated = { ...nexusCfg, dataSources: [...(nexusCfg.dataSources ?? []), src] };
                            setNexusCfg(updated);
                            saveNexusConfig(updated);
                            setSrcDraft({ label: "", type: "auto", url: "", authToken: "" });
                            setShowAddSrc(false);
                            toast({ title: "SOURCE REGISTERED", description: `"${src.label}" added to the import queue.`, className: "bg-card border-primary" });
                          }}
                          className="px-4 py-2 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest hover:bg-primary/90 transition-colors rounded-sm disabled:opacity-40"
                        >
                          Register Source
                        </button>
                        <button
                          disabled={!srcDraft.url || importStatus === "fetching" || importStatus === "merging"}
                          onClick={async () => {
                            const result = await importFromUrl(srcDraft.url, srcDraft.type, srcDraft.authToken, nexusCfg.schemaMap);
                            if (result.error) {
                              toast({ title: "IMPORT FAILED", description: result.error, variant: "destructive" });
                            } else {
                              toast({ title: "IMPORT COMPLETE", description: `${result.productsImported} products · ${result.reviewsMerged} reviews merged.`, className: "bg-card border-primary" });
                              setSrcDraft({ label: "", type: "auto", url: "", authToken: "" });
                              setShowAddSrc(false);
                            }
                          }}
                          className="px-4 py-2 border border-primary/40 text-primary font-mono text-xs uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-40"
                        >
                          {importStatus === "fetching" ? "Fetching…" : importStatus === "merging" ? "Merging…" : "Import Now"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Configured Sources List */}
              {(nexusCfg.dataSources ?? []).length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase text-muted-foreground tracking-widest">Configured Sources</p>
                  {(nexusCfg.dataSources ?? []).map((src) => (
                    <div key={src.id} className="flex items-center gap-3 p-3 border border-border rounded-sm bg-background/40">
                      <span className={`px-1.5 py-0.5 rounded-sm font-mono text-[9px] uppercase tracking-widest border shrink-0 ${
                        src.type === "products" ? "border-primary/40 text-primary bg-primary/10" :
                        src.type === "reviews" ? "border-amber-400/40 text-amber-400 bg-amber-400/10" :
                        "border-border text-muted-foreground"
                      }`}>{src.type === "auto" ? "AUTO" : src.type}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-mono text-xs text-foreground truncate">{src.label}</p>
                        <p className="font-mono text-[10px] text-muted-foreground/50 truncate">{src.url}</p>
                        {src.lastImportedAt && (
                          <p className="font-mono text-[9px] text-muted-foreground/40 mt-0.5">
                            Last import: {new Date(src.lastImportedAt).toLocaleString()} · {src.lastImportCount} items
                          </p>
                        )}
                        {src.lastError && (
                          <p className="font-mono text-[9px] text-destructive mt-0.5">Error: {src.lastError}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          disabled={srcImportingId === src.id || !src.url}
                          onClick={async () => {
                            setSrcImportingId(src.id);
                            const result = await importFromUrl(src.url, src.type, src.authToken, nexusCfg.schemaMap);
                            const updatedSrc: NexusDataSource = {
                              ...src,
                              lastImportedAt: new Date().toISOString(),
                              lastImportCount: result.productsImported + result.reviewsMerged,
                              lastError: result.error ?? null,
                            };
                            const updated = { ...nexusCfg, dataSources: nexusCfg.dataSources.map(s => s.id === src.id ? updatedSrc : s) };
                            setNexusCfg(updated);
                            saveNexusConfig(updated);
                            setSrcImportingId(null);
                            if (result.error) {
                              toast({ title: "IMPORT FAILED", description: result.error, variant: "destructive" });
                            } else {
                              toast({ title: "IMPORT COMPLETE", description: `${result.productsImported} products · ${result.reviewsMerged} reviews merged from "${src.label}".`, className: "bg-card border-primary" });
                            }
                          }}
                          className="px-2.5 py-1.5 border border-primary/40 text-primary font-mono text-[10px] uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-40 flex items-center gap-1"
                        >
                          {srcImportingId === src.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                          {srcImportingId === src.id ? "…" : "Run"}
                        </button>
                        <button
                          onClick={() => {
                            const updated = { ...nexusCfg, dataSources: nexusCfg.dataSources.filter(s => s.id !== src.id) };
                            setNexusCfg(updated);
                            saveNexusConfig(updated);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* File Import */}
              <div className="border-t border-border pt-4">
                <p className="font-mono text-[10px] uppercase text-muted-foreground tracking-widest mb-3">Import from File (JSON)</p>
                <div className="flex items-center gap-3 flex-wrap">
                  <select
                    value={fileImportType}
                    onChange={e => setFileImportType(e.target.value as DataType)}
                    className="bg-background border border-border rounded-sm px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:border-primary"
                  >
                    <option value="auto">AUTO-DETECT</option>
                    <option value="products">PRODUCTS</option>
                    <option value="reviews">REVIEWS</option>
                  </select>
                  <input
                    ref={nexusFileRef}
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const result = await importFromFile(file, fileImportType, nexusCfg.schemaMap);
                      if (result.error) {
                        toast({ title: "FILE IMPORT FAILED", description: result.error, variant: "destructive" });
                      } else {
                        toast({ title: "FILE IMPORT COMPLETE", description: `Detected: ${result.detectedType.toUpperCase()} · ${result.productsImported} products · ${result.reviewsMerged} new reviews · ${result.totalInPayload} total records.`, className: "bg-card border-primary" });
                      }
                      if (nexusFileRef.current) nexusFileRef.current.value = "";
                    }}
                  />
                  <button
                    disabled={importStatus === "parsing" || importStatus === "merging"}
                    onClick={() => nexusFileRef.current?.click()}
                    className="flex items-center gap-2 px-4 py-2 border border-border font-mono text-xs uppercase tracking-widest text-muted-foreground hover:border-primary hover:text-primary transition-colors rounded-sm disabled:opacity-40"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {importStatus === "parsing" ? "Parsing…" : importStatus === "merging" ? "Merging…" : "Choose File"}
                  </button>
                  {importResult && !importResult.error && (
                    <span className="font-mono text-[10px] text-green-400 border border-green-400/30 bg-green-400/5 px-2.5 py-1.5 rounded-sm">
                      ✓ {importResult.detectedType} · {importResult.productsImported}P · {importResult.reviewsMerged}R
                    </span>
                  )}
                  {importResult?.error && (
                    <span className="font-mono text-[10px] text-destructive border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 rounded-sm">
                      ✗ {importResult.error}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* V19 — Global Exchange Nexus: Force Currency Update */}
            <div className="bg-card border border-border rounded-sm p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-1">GLOBAL EXCHANGE UPLINK</h3>
                  <p className="font-mono text-xs text-muted-foreground/60">
                    Forces a live rate refresh from open.er-api.com. Rates auto-sync every 72h; use only when rates appear stale.
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground/40 mt-2 uppercase tracking-widest">
                    {lastUpdated
                      ? `Last uplink: ${new Date(lastUpdated).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
                      : "No uplink recorded — using offline baseline rates"}
                  </p>
                </div>
                <button
                  disabled={syncStatus === "syncing"}
                  onClick={async () => {
                    const ok = await forceUpdate();
                    if (ok) {
                      toast({
                        title: "[!] EXCHANGE RATES SYNCHRONIZED VIA GLOBAL UPLINK",
                        description: "Live rates successfully pulled from open.er-api.com",
                        className: "bg-card border-primary text-foreground font-mono",
                      });
                    } else {
                      toast({
                        title: "[!] UPLINK FAILED",
                        description: "Could not reach exchange API. Offline baseline rates remain active.",
                        variant: "destructive",
                        className: "font-mono",
                      });
                    }
                  }}
                  className={`shrink-0 flex items-center gap-2 px-5 py-2.5 border rounded-sm font-mono text-xs uppercase tracking-widest transition-all ${
                    syncStatus === "syncing"
                      ? "border-primary/40 text-primary/40 cursor-not-allowed"
                      : "border-primary text-primary hover:bg-primary/10"
                  }`}
                >
                  {syncStatus === "syncing" ? (
                    <>
                      <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="31.4" strokeDashoffset="10" />
                      </svg>
                      SYNCING…
                    </>
                  ) : (
                    "FORCE CURRENCY UPDATE"
                  )}
                </button>
              </div>
            </div>

            {/* Local Core Stats */}
            <div className="bg-card border border-border rounded-sm p-6">
              <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-4">LOCAL CORE STATUS</h3>
              {(() => {
                ensureTitanCore();
                const items = readTitanCore();
                const cats = new Map<string, number>();
                items.forEach(p => cats.set(p.categorySlug, (cats.get(p.categorySlug) || 0) + 1));
                const outOfStock = items.filter(p => p.stock === 0).length;
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-background border border-border rounded-sm p-3">
                        <p className="font-mono text-2xl font-bold text-primary">{items.length}</p>
                        <p className="font-mono text-[10px] uppercase text-muted-foreground mt-0.5">Total Items</p>
                      </div>
                      <div className="bg-background border border-border rounded-sm p-3">
                        <p className="font-mono text-2xl font-bold">{cats.size}</p>
                        <p className="font-mono text-[10px] uppercase text-muted-foreground mt-0.5">Categories</p>
                      </div>
                      <div className="bg-background border border-border rounded-sm p-3">
                        <p className="font-mono text-2xl font-bold text-destructive">{outOfStock}</p>
                        <p className="font-mono text-[10px] uppercase text-muted-foreground mt-0.5">Out of Stock</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Array.from(cats.entries()).map(([slug, count]) => (
                        <div key={slug} className="flex justify-between items-center bg-background border border-border rounded-sm px-3 py-2">
                          <span className="font-mono text-[10px] uppercase text-muted-foreground">{slug}</span>
                          <span className="font-mono text-xs text-primary font-bold">{count}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        localStorage.removeItem("axiom_local_core");
                        ensureTitanCore();
                        toast({ title: "LOCAL CORE RESEEDED", description: "151 items restored from factory data.", className: "bg-card border-primary" });
                      }}
                      className="flex items-center gap-2 px-4 py-2 border border-border text-muted-foreground font-mono text-xs uppercase hover:border-destructive hover:text-destructive transition-colors rounded-sm"
                    >
                      <X className="w-3 h-3" /> Reseed Local Core
                    </button>
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}

        {/* ===================== TRANSMISSIONS TAB ===================== */}
        {tab === "transmissions" && (() => {
          const userReviews: { id: string; productId: number; name: string; rating: number; comment: string; createdAt: number; verifiedStatus?: boolean }[] = (() => {
            try { return JSON.parse(localStorage.getItem("axiom_reviews") || "[]"); } catch { return []; }
          })();
          const localReviews: typeof userReviews = (() => {
            try { return JSON.parse(localStorage.getItem("axiom_local_reviews") || "[]"); } catch { return []; }
          })();
          const allReviews = [...userReviews, ...localReviews];
          const purgeReview = (id: string) => {
            const next = userReviews.filter(r => r.id !== id);
            localStorage.setItem("axiom_reviews", JSON.stringify(next));
            const nextLocal = localReviews.filter(r => r.id !== id);
            localStorage.setItem("axiom_local_reviews", JSON.stringify(nextLocal));
            toast({ title: "TRANSMISSION PURGED", description: `Review ${id.slice(0, 8)} removed.`, variant: "destructive" });
          };
          const purgeAll = () => {
            localStorage.removeItem("axiom_reviews");
            localStorage.removeItem("axiom_local_reviews");
            toast({ title: "ALL TRANSMISSIONS PURGED", description: "Both review stores cleared.", variant: "destructive" });
          };
          const analyzedCount = allReviews.filter(r => sentiments[r.id] && sentiments[r.id] !== "pending").length;
          const positiveCount = allReviews.filter(r => (sentiments[r.id] as SentimentResult)?.sentiment === "POSITIVE").length;
          const criticalCount = allReviews.filter(r => (sentiments[r.id] as SentimentResult)?.sentiment === "CRITICAL").length;

          return (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              {/* Header */}
              <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
                <div>
                  <h2 className="font-heading font-bold text-xl uppercase tracking-wider mb-1">Transmission Moderator</h2>
                  <p className="font-mono text-xs text-muted-foreground uppercase tracking-widest">
                    {allReviews.length} total · {userReviews.length} operator · {localReviews.length} legacy
                    {analyzedCount > 0 && (
                      <> · <span className="text-green-400">{positiveCount} POSITIVE</span> · <span className="text-destructive">{criticalCount} CRITICAL</span></>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => handleScanAllSentiments(allReviews)}
                    disabled={scanningAll || allReviews.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 border border-primary/40 text-primary font-mono text-xs uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-40"
                  >
                    {scanningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {scanningAll ? "Scanning…" : "✦ Scan All Sentiments"}
                  </button>
                  <button
                    onClick={() => { if (confirm("Purge ALL transmissions? This cannot be undone.")) purgeAll(); }}
                    className="flex items-center gap-2 px-4 py-2 border border-destructive/50 text-destructive font-mono text-xs uppercase tracking-widest hover:bg-destructive/10 transition-colors rounded-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Purge All
                  </button>
                </div>
              </div>

              {allReviews.length === 0 ? (
                <div className="text-center py-20 border border-dashed border-border/30 rounded-sm">
                  <p className="font-mono text-xs text-muted-foreground uppercase tracking-widest">No transmissions on file.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {allReviews.sort((a, b) => b.createdAt - a.createdAt).map(review => {
                    const sent = sentiments[review.id];
                    const isScanning = scanningId === review.id;
                    const sentResult = sent && sent !== "pending" ? sent as SentimentResult : null;

                    const borderClass = sentResult
                      ? sentResult.sentiment === "POSITIVE"
                        ? "border-green-400/40 bg-green-400/[0.03]"
                        : sentResult.sentiment === "CRITICAL"
                          ? "border-destructive/40 bg-destructive/[0.03]"
                          : "border-border/40"
                      : "border-border/40";

                    return (
                      <div key={review.id} className={`border rounded-sm p-4 bg-card/50 flex items-start gap-4 transition-colors ${borderClass}`}>
                        {/* Sentiment indicator strip */}
                        <div className={`w-0.5 self-stretch rounded-full shrink-0 ${
                          sentResult?.sentiment === "POSITIVE" ? "bg-green-400" :
                          sentResult?.sentiment === "CRITICAL" ? "bg-destructive" :
                          "bg-border"
                        }`} />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="font-mono text-xs font-bold">{review.name}</span>
                            {review.verifiedStatus && (
                              <span className="font-mono text-[9px] uppercase tracking-widest text-yellow-400 border border-yellow-400/30 px-1 py-0.5 rounded-sm">Legacy Op</span>
                            )}
                            <span className="font-mono text-[9px] text-muted-foreground">Product #{review.productId}</span>
                            <span className="font-mono text-[9px] text-primary">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                            <span className="font-mono text-[9px] text-muted-foreground">{new Date(review.createdAt).toLocaleDateString()}</span>

                            {/* Sentiment badge */}
                            <AnimatePresence mode="wait">
                              {isScanning || sent === "pending" ? (
                                <motion.span key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                  className="flex items-center gap-1 font-mono text-[9px] text-primary border border-primary/30 bg-primary/5 px-1.5 py-0.5 rounded-sm uppercase">
                                  <Loader2 className="w-2.5 h-2.5 animate-spin" /> Scanning
                                </motion.span>
                              ) : sentResult ? (
                                <motion.span key="result" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                                  className={`flex items-center gap-1 font-mono text-[9px] border px-1.5 py-0.5 rounded-sm uppercase tracking-widest font-bold ${
                                    sentResult.sentiment === "POSITIVE"
                                      ? "text-green-400 border-green-400/40 bg-green-400/10"
                                      : sentResult.sentiment === "CRITICAL"
                                        ? "text-destructive border-destructive/40 bg-destructive/10"
                                        : "text-muted-foreground border-border"
                                  }`}>
                                  {sentResult.sentiment === "POSITIVE" ? <ThumbsUp className="w-2.5 h-2.5" /> : sentResult.sentiment === "CRITICAL" ? <ThumbsDown className="w-2.5 h-2.5" /> : null}
                                  {sentResult.sentiment}
                                </motion.span>
                              ) : null}
                            </AnimatePresence>
                          </div>

                          <p className="font-mono text-xs text-muted-foreground leading-relaxed line-clamp-2">{review.comment}</p>

                          {/* AI summary */}
                          {sentResult?.summary && (
                            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                              className="font-mono text-[10px] text-primary/60 mt-1.5 italic">
                              ↳ {sentResult.summary}
                            </motion.p>
                          )}
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <button
                            onClick={() => purgeReview(review.id)}
                            className="p-1.5 border border-border hover:border-destructive hover:text-destructive text-muted-foreground transition-colors rounded-sm"
                            title="Purge this transmission"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={isScanning || scanningAll}
                            onClick={() => handleScanSentiment(review)}
                            className="p-1.5 border border-primary/30 text-primary/60 hover:text-primary hover:border-primary/60 transition-colors rounded-sm disabled:opacity-30"
                            title="Analyze sentiment"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        })()}

        {/* ===================== INTELLIGENCE HUB TAB ===================== */}
        {tab === "hub" && (
          <motion.div
            key="hub"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2 mb-1">
                  <BrainCircuit className="w-4 h-4 text-primary" /> INTELLIGENCE HUB — PHASE 1 · 2
                </h2>
                <p className="text-2xl font-heading font-bold uppercase tracking-tight">Neural Switchboard</p>
                <p className="font-mono text-xs text-muted-foreground mt-1 max-w-xl">
                  Configure AI providers, route tasks to specific models, and verify connectivity.
                  Keys persist to <code className="text-primary">axiom_ai_vault</code>; routing to <code className="text-primary">axiom_ai_switchboard</code>.
                </p>
              </div>
              {vaultSavedAt && (
                <div className="flex items-center gap-2 px-3 py-1.5 border border-green-400/30 bg-green-400/5 rounded-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  <span className="font-mono text-[10px] text-green-400 uppercase tracking-widest">Vault synced {vaultSavedAt}</span>
                </div>
              )}
            </div>

            {/* ── ACTIVE INTELLIGENCE (Global Default) ── */}
            <div className="bg-card border border-primary/20 rounded-sm p-5">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2 mb-4">
                <BrainCircuit className="w-3.5 h-3.5 text-primary" /> Active Intelligence — Global Default
              </p>
              <div className="flex items-center gap-4 flex-wrap">
                <select
                  value={switchboard.globalDefault}
                  onChange={(e) => handleSwitchboardChange({ globalDefault: e.target.value as ProviderId | "auto" })}
                  className="bg-background border border-primary/30 rounded-sm px-4 py-2.5 font-mono text-sm text-foreground focus:outline-none focus:border-primary transition-colors min-w-48"
                >
                  <option value="auto">⚡ AUTO — First configured</option>
                  {PROVIDERS.map((p) => {
                    const hasKey = p.id === "ollama"
                      ? !!vaultKeys.ollamaUrl
                      : !!vaultKeys[p.id as keyof typeof vaultKeys];
                    return (
                      <option key={p.id} value={p.id}>
                        {hasKey ? "✓" : "○"} {p.label} · {p.subtitle}
                      </option>
                    );
                  })}
                </select>
                <div className="flex-1 min-w-0">
                  {switchboard.globalDefault === "auto" ? (
                    <p className="font-mono text-[11px] text-muted-foreground/60">
                      Resolves to the first provider with a configured key: OpenAI → Gemini → Groq → Ollama.
                    </p>
                  ) : (
                    <p className="font-mono text-[11px] text-primary/70">
                      {PROVIDERS.find((p) => p.id === switchboard.globalDefault)?.label} — {PROVIDERS.find((p) => p.id === switchboard.globalDefault)?.model} forced as global default.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* ── TASK-SPECIFIC ROUTING ── */}
            <div className="bg-card border border-border rounded-sm p-5">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2 mb-1">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Task-Specific Routing
              </p>
              <p className="font-mono text-[11px] text-muted-foreground/50 mb-4">
                Override the global default for individual task types. Components calling <code className="text-primary">useAI()</code> pass a task ID to get the right model automatically.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(Object.entries(TASK_LABELS) as [TaskId, string][]).map(([taskId, label]) => {
                  const current = switchboard.taskRouting[taskId] ?? "default";
                  return (
                    <div key={taskId} className="flex flex-col gap-1.5 p-3 border border-border/60 rounded-sm bg-background/30">
                      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
                      <select
                        value={current}
                        onChange={(e) => handleTaskRouteChange(taskId, e.target.value as ProviderId | "default")}
                        className="bg-background border border-border rounded-sm px-2.5 py-1.5 font-mono text-xs text-foreground focus:outline-none focus:border-primary transition-colors"
                      >
                        <option value="default">↳ Global Default</option>
                        {PROVIDERS.map((p) => (
                          <option key={p.id} value={p.id}>{p.label} · {p.subtitle}</option>
                        ))}
                      </select>
                      {current !== "default" && (
                        <span className="font-mono text-[9px] text-primary uppercase tracking-widest">
                          → {PROVIDERS.find((p) => p.id === current)?.model}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Provider credential grid with PING */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5" /> Credential Vault
                  <span className="text-muted-foreground/40 normal-case tracking-normal font-normal">
                    — {VAULT_PROVIDERS.filter((p) => vaultKeys[p.id].trim()).length} / {VAULT_PROVIDERS.length} linked
                    {vaultEncrypt ? " · obfuscated" : ""}
                  </span>
                </p>
                <button
                  onClick={() => setVaultEncrypt((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1 border rounded-sm font-mono text-[10px] uppercase tracking-widest transition-all ${
                    vaultEncrypt
                      ? "border-primary/50 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
                  }`}
                >
                  {vaultEncrypt ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                  {vaultEncrypt ? "Obfuscation ON" : "Obfuscation OFF"}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {VAULT_PROVIDERS.map((prov) => {
                  const Icon = prov.icon;
                  const val = vaultKeys[prov.id];
                  const visible = vaultShowMap[prov.id];
                  const isFilled = val.trim().length > 0;
                  const ping = pingResults[prov.id];
                  const isPinging = !!pinging[prov.id];

                  return (
                    <div
                      key={prov.id}
                      className={`bg-card border rounded-sm p-5 flex flex-col gap-3 transition-colors ${
                        ping?.ok ? "border-green-400/30" : ping && !ping.ok ? "border-destructive/30" : isFilled ? "border-primary/30" : "border-border"
                      }`}
                    >
                      {/* Card header */}
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-sm border flex items-center justify-center shrink-0 ${
                          ping?.ok ? "border-green-400/40 bg-green-400/10" :
                          ping && !ping.ok ? "border-destructive/40 bg-destructive/10" :
                          isFilled ? "border-primary/40 bg-primary/10" : "border-border bg-muted/20"
                        }`}>
                          <Icon className={`w-4 h-4 ${
                            ping?.ok ? "text-green-400" :
                            ping && !ping.ok ? "text-destructive" :
                            isFilled ? "text-primary" : "text-muted-foreground"
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-heading font-bold text-sm uppercase tracking-wide">{prov.label}</p>
                          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest">{prov.subtitle}</p>
                        </div>
                        {/* Ping status badge */}
                        <AnimatePresence mode="wait">
                          {isPinging ? (
                            <motion.span key="pinging" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                              className="flex items-center gap-1 font-mono text-[9px] text-primary border border-primary/30 bg-primary/5 px-2 py-0.5 rounded-sm uppercase tracking-widest">
                              <Loader2 className="w-2.5 h-2.5 animate-spin" /> Pinging
                            </motion.span>
                          ) : ping ? (
                            <motion.span key="result" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                              className={`flex items-center gap-1 font-mono text-[9px] border px-2 py-0.5 rounded-sm uppercase tracking-widest ${
                                ping.ok
                                  ? "text-green-400 border-green-400/40 bg-green-400/10"
                                  : "text-destructive border-destructive/40 bg-destructive/10"
                              }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${ping.ok ? "bg-green-400 animate-pulse" : "bg-destructive"}`} />
                              {ping.label}
                            </motion.span>
                          ) : isFilled ? (
                            <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                              className="flex items-center gap-1 font-mono text-[9px] text-muted-foreground/60 border border-border px-2 py-0.5 rounded-sm uppercase tracking-widest">
                              <span className="w-1 h-1 bg-muted-foreground/40 rounded-full" /> Idle
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      </div>

                      {/* Key input + eye toggle */}
                      <div className="relative">
                        <input
                          type={visible || prov.isUrl ? "text" : "password"}
                          autoComplete="new-password"
                          spellCheck={false}
                          placeholder={prov.placeholder}
                          value={val}
                          onChange={(e) => {
                            setVaultKeys((k) => ({ ...k, [prov.id]: e.target.value }));
                            setPingResults((r) => { const n = { ...r }; delete n[prov.id]; return n; });
                          }}
                          className="w-full bg-background border border-border rounded-sm px-3 py-2.5 pr-10 font-mono text-xs text-foreground placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary transition-colors"
                        />
                        {!prov.isUrl && (
                          <button
                            type="button"
                            onClick={() => setVaultShowMap((m) => ({ ...m, [prov.id]: !m[prov.id] }))}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>

                      {/* Ping button + clear + latency */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={!isFilled || isPinging}
                          onClick={() => handlePing(prov.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-primary/30 text-primary font-mono text-[10px] uppercase tracking-widest hover:bg-primary/10 transition-colors rounded-sm disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          {isPinging ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                          {isPinging ? "Pinging…" : "[ PING ]"}
                        </button>
                        {ping?.ms != null && (
                          <span className="font-mono text-[10px] text-muted-foreground/50">{ping.ms}ms</span>
                        )}
                        {isFilled && (
                          <button
                            type="button"
                            onClick={() => {
                              setVaultKeys((k) => ({ ...k, [prov.id]: "" }));
                              setPingResults((r) => { const n = { ...r }; delete n[prov.id]; return n; });
                            }}
                            className="ml-auto font-mono text-[10px] text-muted-foreground hover:text-destructive transition-colors flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Clear
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Encryption notice (compact) */}
            {vaultEncrypt && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="font-mono text-[10px] text-primary/60 border border-primary/20 bg-primary/5 rounded-sm px-4 py-2"
              >
                ⚠ Base64 obfuscation active — keys will be encoded on save. This is not cryptographic encryption.
              </motion.div>
            )}

            {/* Save / Clear row */}
            <div className="flex items-center gap-3 flex-wrap">
              <motion.button
                onClick={handleVaultSave}
                disabled={vaultSaving}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-mono text-xs uppercase tracking-widest rounded-sm disabled:opacity-60 transition-colors"
              >
                {vaultSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                {vaultSaving ? "Uplink…" : "Secure Uplink"}
              </motion.button>

              <button
                onClick={handleVaultClear}
                className="flex items-center gap-2 px-4 py-3 border border-border text-muted-foreground font-mono text-xs uppercase tracking-widest hover:border-destructive/50 hover:text-destructive rounded-sm transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Purge Vault
              </button>
            </div>

            {/* Phase roadmap */}
            <div className="border border-border rounded-sm p-5 bg-card/50 space-y-3">
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <BrainCircuit className="w-3.5 h-3.5" /> Upcoming Intelligence Phases
              </p>
              {[
                { phase: "Phase 2", label: "Neural Switchboard", desc: "Global AI default, task-specific routing, and live provider connectivity ping.", status: "active" },
                { phase: "Phase 3", label: "Tactical Deployment", desc: "Vision scan → Auto-Manifest, ✦ Generate Desc from specs, Transmission sentiment analysis, fallback routing.", status: "active" },
                { phase: "Phase 4", label: "Build Advisor", desc: "Chat-based PC build recommendations powered by Groq or Ollama.", status: "planned" },
                { phase: "Phase 5", label: "Anomaly Detection", desc: "Flag unusual price or stock patterns using local ML inference.", status: "planned" },
              ].map((item) => (
                <div key={item.phase} className={`flex items-start gap-3 p-3 border rounded-sm ${item.status === "active" ? "border-primary/30 bg-primary/5" : "border-border/50 bg-background/30"}`}>
                  <span className={`font-mono text-[9px] uppercase tracking-widest border px-1.5 py-0.5 rounded-sm shrink-0 mt-0.5 ${item.status === "active" ? "text-green-400 border-green-400/40 bg-green-400/10" : "text-primary border-primary/30 bg-primary/5"}`}>
                    {item.phase} {item.status === "active" ? "✓" : ""}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-heading font-bold text-xs">{item.label}</p>
                    <p className="font-mono text-[10px] text-muted-foreground/60 mt-0.5">{item.desc}</p>
                  </div>
                  <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground/40 border border-border/30 px-1.5 py-0.5 rounded-sm shrink-0">
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ═══════════════ HOME EDITOR TAB ═══════════════════════════════════ */}
        {tab === "home-editor" && (
          <HomeEditorSection />
        )}

      </div>

      {/* Price modal */}
      <AnimatePresence>
        {priceModal && (
          <PriceModal product={priceModal} onClose={() => setPriceModal(null)} onSave={handlePriceUpdate} />
        )}
      </AnimatePresence>
    </Layout>
  );
}
