/**
 * Section Background Library — 10 backgrounds for the BentoGrid cards.
 * 5 static (no animation), 5 animated (reusing hero-backgrounds).
 * Each is a self-contained component that fills its container absolutely.
 */

import type { ComponentType } from "react";
import {
  GpuFanBg, CpuDieBg, CircuitTracesBg, RamArrayBg, HeatsinkBg,
} from "@/components/hero-backgrounds";

/* ══════════════════════════════════════════════════════════════════════════
   STATIC BACKGROUNDS (5)
   ══════════════════════════════════════════════════════════════════════════ */

function GpuPhotoBg() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/category-gpu.png`}
      alt=""
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

function CpuPhotoBg() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/category-cpu.png`}
      alt=""
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

function DarkGlowBg() {
  return (
    <div style={{
      position: "absolute", inset: 0,
      background: "radial-gradient(ellipse at 30% 40%, #0d2535 0%, #060c14 60%, #020408 100%)",
    }} />
  );
}

function TechGridBg() {
  return (
    <div style={{
      position: "absolute", inset: 0,
      backgroundColor: "#060a0d",
      backgroundImage: "radial-gradient(circle, #1a3040 1.2px, transparent 1.2px)",
      backgroundSize: "22px 22px",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 50% 50%, rgba(0,180,220,0.10), transparent 65%)",
      }} />
    </div>
  );
}

function CarbonBg() {
  return (
    <div style={{
      position: "absolute", inset: 0,
      backgroundColor: "#0c0c0c",
      backgroundImage: [
        "repeating-linear-gradient(135deg, rgba(38,38,38,0.9) 0px, rgba(38,38,38,0.9) 1px, transparent 0px, transparent 50%)",
        "repeating-linear-gradient(45deg,  rgba(38,38,38,0.9) 0px, rgba(38,38,38,0.9) 1px, transparent 0px, transparent 50%)",
      ].join(", "),
      backgroundSize: "8px 8px",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse at 40% 30%, rgba(0,212,255,0.07), transparent 60%)",
      }} />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
   REGISTRY
   ══════════════════════════════════════════════════════════════════════════ */

export type SectionBgId =
  | "gpu-photo" | "cpu-photo" | "dark-glow" | "tech-grid" | "carbon"
  | "gpu-fan"   | "cpu-die"  | "circuit-traces" | "ram-array" | "heatsink";

export interface SectionBgEntry {
  label: string;
  isPhoto: boolean;  // true = use luminosity-blend treatment in bento card
  component: ComponentType;
}

export const SECTION_BG: Record<SectionBgId, SectionBgEntry> = {
  /* static */
  "gpu-photo":      { label: "GPU Photo",      isPhoto: true,  component: GpuPhotoBg },
  "cpu-photo":      { label: "CPU Photo",      isPhoto: true,  component: CpuPhotoBg },
  "dark-glow":      { label: "Dark Glow",      isPhoto: false, component: DarkGlowBg },
  "tech-grid":      { label: "Tech Grid",      isPhoto: false, component: TechGridBg },
  "carbon":         { label: "Carbon Fiber",   isPhoto: false, component: CarbonBg },
  /* animated */
  "gpu-fan":        { label: "GPU Fan",        isPhoto: false, component: GpuFanBg },
  "cpu-die":        { label: "CPU Die",        isPhoto: false, component: CpuDieBg },
  "circuit-traces": { label: "Circuit Traces", isPhoto: false, component: CircuitTracesBg },
  "ram-array":      { label: "RAM Array",      isPhoto: false, component: RamArrayBg },
  "heatsink":       { label: "Heatsink",       isPhoto: false, component: HeatsinkBg },
};

export const SECTION_BG_STATIC:   SectionBgId[] = ["gpu-photo", "cpu-photo", "dark-glow", "tech-grid", "carbon"];
export const SECTION_BG_ANIMATED: SectionBgId[] = ["gpu-fan", "cpu-die", "circuit-traces", "ram-array", "heatsink"];
export const SECTION_BG_IDS:      SectionBgId[] = [...SECTION_BG_STATIC, ...SECTION_BG_ANIMATED];
