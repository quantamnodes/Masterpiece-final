/**
 * HomeEditorSection — isolated component for the Dashboard Home Editor tab.
 *
 * By owning its own state, any change here (typing, selecting backgrounds)
 * only re-renders THIS component — NOT the entire Dashboard, Navbar, or Layout.
 * This prevents the navbar from becoming unresponsive after edits.
 */

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Save, Zap, ZapOff, Brain } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useAmbientConfig,
  pulseSpeedToDuration,
  type AmbientConfig,
} from "@/hooks/use-ambient-config";
import {
  loadHomeContent,
  saveHomeContent,
  DEFAULT_HOME_CONTENT,
  type HomeContent,
  type FeaturedFilter,
} from "@/hooks/use-home-content";
import { HERO_BACKGROUNDS, HERO_BG_IDS, type HeroBgId } from "@/components/hero-backgrounds";
import { useNeuralColorStore } from "@/stores/neural-color-store";
import {
  SECTION_BG,
  SECTION_BG_STATIC,
  SECTION_BG_ANIMATED,
  type SectionBgId,
} from "@/components/section-backgrounds";

export function HomeEditorSection() {
  const { toast } = useToast();
  const [homeContent, setHomeContent] = useState<HomeContent>(loadHomeContent);
  const [homeSaving, setHomeSaving] = useState(false);
  const [ambientConfig, setAmbientConfig] = useAmbientConfig();
  const { neuralReactionMode, setNeuralReactionMode, currentGlowColor } = useNeuralColorStore();

  return (
    <motion.div
      key="home-editor"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="space-y-8"
    >
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-heading font-black text-2xl tracking-tight">Home Editor</h2>
          <p className="text-sm text-muted-foreground mt-1 font-mono">
            Edit homepage hero copy and statistics. Changes are instant on the live site.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          disabled={homeSaving}
          onClick={() => {
            setHomeSaving(true);
            try {
              saveHomeContent(homeContent);
              toast({ title: "Home content saved", description: "Live site updated immediately." });
            } catch {
              toast({ title: "Save failed", variant: "destructive" });
            } finally {
              setHomeSaving(false);
            }
          }}
          className="btn-primary text-sm px-5 py-2 flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {homeSaving ? "Saving…" : "Save All"}
        </motion.button>
      </div>

      {/* ── Background Gallery ──────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-5">
        <div>
          <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
            Hero Background
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Select an animated hardware scene. Saves instantly with "Save All".
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {HERO_BG_IDS.map((id) => {
            const { label, component: BgPreview } = HERO_BACKGROUNDS[id as HeroBgId];
            const isActive = (homeContent.hero.heroBg || "gpu-fan") === id;
            return (
              <motion.button
                key={id}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() =>
                  setHomeContent(c => ({ ...c, hero: { ...c.hero, heroBg: id } }))
                }
                className="relative flex flex-col items-center gap-2 p-0 bg-transparent border-none outline-none cursor-pointer"
              >
                <div
                  className="relative w-full overflow-hidden rounded-md border-2 transition-all duration-200"
                  style={{
                    height: 120,
                    borderColor: isActive ? "var(--glow-color, #00d4ff)" : "#2a2a2a",
                    boxShadow: isActive ? "0 0 14px 2px rgba(0,212,255,0.35)" : "none",
                  }}
                >
                  <div style={{ position: "absolute", inset: 0, transform: "scale(1)", transformOrigin: "top left" }}>
                    <BgPreview />
                  </div>
                  {!isActive && (
                    <div className="absolute inset-0 bg-black/40 pointer-events-none" />
                  )}
                  {isActive && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                      <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                        <path d="M1 4L3.5 6.5L9 1" stroke="#000" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: isActive ? "var(--glow-color, #00d4ff)" : "#555" }}>
                  {label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* ── Hero Section ────────────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-5">
        <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
          Hero Text
        </h3>

        <div className="bg-black/40 border border-border/30 rounded-md px-6 py-5 mb-2">
          <div className="font-heading font-black text-2xl leading-tight tracking-tight">
            <span className="text-foreground">{homeContent.hero.headlineLine1}{" "}</span>
            <span className="bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              {homeContent.hero.headlineAccent}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-2 font-mono">← Live headline preview</p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Badge Text</label>
            <input
              className="input-dark w-full"
              value={homeContent.hero.badgeText}
              onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, badgeText: e.target.value } }))}
              placeholder="Next-Gen Architecture Available"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Headline (plain words)</label>
              <input
                className="input-dark w-full"
                value={homeContent.hero.headlineLine1}
                onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, headlineLine1: e.target.value } }))}
                placeholder="Architecture of"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Headline (gradient word)</label>
              <input
                className="input-dark w-full"
                value={homeContent.hero.headlineAccent}
                onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, headlineAccent: e.target.value } }))}
                placeholder="Tomorrow."
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Subline</label>
            <textarea
              className="input-dark w-full resize-none h-20"
              value={homeContent.hero.subline}
              onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, subline: e.target.value } }))}
              placeholder="Engineered for those who refuse compromise…"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Primary CTA Label</label>
              <input
                className="input-dark w-full"
                value={homeContent.hero.primaryCta}
                onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, primaryCta: e.target.value } }))}
                placeholder="Initialize Setup"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Secondary CTA Label</label>
              <input
                className="input-dark w-full"
                value={homeContent.hero.secondaryCta}
                onChange={e => setHomeContent(c => ({ ...c, hero: { ...c.hero, secondaryCta: e.target.value } }))}
                placeholder="Explore GPUs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Manifesto Strip ─────────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
              Manifesto Strip
            </h3>
            <p className="text-xs text-muted-foreground mt-1 font-mono">
              Scrolling phrases between the grid and products sections
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setHomeContent(c => ({
                ...c,
                manifesto: { phrases: [...(c.manifesto?.phrases ?? []), "NEW PHRASE"] },
              }))
            }
            className="text-xs font-mono px-3 py-1.5 border border-primary/30 text-primary hover:bg-primary/10 rounded-md transition-colors"
          >
            + Add Phrase
          </button>
        </div>

        <div className="space-y-2">
          {(homeContent.manifesto?.phrases ?? []).map((phrase, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-xs font-mono text-muted-foreground w-5 shrink-0">{idx + 1}.</span>
              <input
                className="input-dark flex-1 font-mono text-xs uppercase tracking-widest"
                value={phrase}
                onChange={e => {
                  const updated = [...(homeContent.manifesto?.phrases ?? [])];
                  updated[idx] = e.target.value.toUpperCase();
                  setHomeContent(c => ({ ...c, manifesto: { phrases: updated } }));
                }}
                placeholder="PHRASE TEXT"
              />
              <button
                type="button"
                onClick={() => {
                  const updated = (homeContent.manifesto?.phrases ?? []).filter((_, i) => i !== idx);
                  setHomeContent(c => ({ ...c, manifesto: { phrases: updated } }));
                }}
                disabled={(homeContent.manifesto?.phrases ?? []).length <= 1}
                className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 text-sm font-mono px-2"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Hardware Matrix ─────────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-6">
        <div>
          <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
            Hardware Matrix
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Edit the category grid section heading and each card's title, subtitle, and background image.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Section Heading</label>
            <input
              className="input-dark w-full"
              value={homeContent.bento.heading}
              onChange={e => setHomeContent(c => ({ ...c, bento: { ...c.bento, heading: e.target.value } }))}
              placeholder="Hardware Matrix"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Section Subheading</label>
            <input
              className="input-dark w-full"
              value={homeContent.bento.subheading}
              onChange={e => setHomeContent(c => ({ ...c, bento: { ...c.bento, subheading: e.target.value } }))}
              placeholder="SELECT COMPONENT PROTOCOL"
            />
          </div>
        </div>

        {homeContent.bento.cells.map((cell, ci) => (
          <div key={ci} className="border border-border/30 rounded-md p-4 space-y-4">
            <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
              Card {ci + 1}{ci === 0 ? " — Featured (large)" : ""}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Title</label>
                <input
                  className="input-dark w-full"
                  value={cell.title}
                  onChange={e => {
                    const cells = homeContent.bento.cells.map((c, i) =>
                      i === ci ? { ...c, title: e.target.value } : c
                    ) as HomeContent["bento"]["cells"];
                    setHomeContent(c => ({ ...c, bento: { ...c.bento, cells } }));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Subtitle</label>
                <input
                  className="input-dark w-full"
                  value={cell.subtitle}
                  onChange={e => {
                    const cells = homeContent.bento.cells.map((c, i) =>
                      i === ci ? { ...c, subtitle: e.target.value } : c
                    ) as HomeContent["bento"]["cells"];
                    setHomeContent(c => ({ ...c, bento: { ...c.bento, cells } }));
                  }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Link URL</label>
              <input
                className="input-dark w-full"
                value={cell.link}
                onChange={e => {
                  const cells = homeContent.bento.cells.map((c, i) =>
                    i === ci ? { ...c, link: e.target.value } : c
                  ) as HomeContent["bento"]["cells"];
                  setHomeContent(c => ({ ...c, bento: { ...c.bento, cells } }));
                }}
                placeholder="/products?category=gpus"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Static Backgrounds</p>
              <div className="grid grid-cols-5 gap-2">
                {SECTION_BG_STATIC.map(id => {
                  const { label, component: Prev } = SECTION_BG[id as SectionBgId];
                  const active = cell.imageKey === id;
                  return (
                    <motion.button
                      key={id}
                      whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        const cells = homeContent.bento.cells.map((c, i) =>
                          i === ci ? { ...c, imageKey: id } : c
                        ) as HomeContent["bento"]["cells"];
                        setHomeContent(c => ({ ...c, bento: { ...c.bento, cells } }));
                      }}
                      className="flex flex-col items-center gap-1.5 bg-transparent border-none p-0 cursor-pointer"
                    >
                      <div className="relative w-full overflow-hidden rounded border-2 transition-all duration-200"
                        style={{ height: 52, borderColor: active ? "var(--glow-color,#00d4ff)" : "#2a2a2a", boxShadow: active ? "0 0 10px 1px rgba(0,212,255,0.3)" : "none" }}>
                        <div style={{ position: "absolute", inset: 0 }}><Prev /></div>
                        {!active && <div className="absolute inset-0 bg-black/40 pointer-events-none" />}
                        {active && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                            <svg width="8" height="6" viewBox="0 0 8 6" fill="none"><path d="M1 3L3 5L7 1" stroke="#000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </div>
                        )}
                      </div>
                      <span className="text-[9px] font-mono uppercase tracking-widest" style={{ color: active ? "var(--glow-color,#00d4ff)" : "#555" }}>{label}</span>
                    </motion.button>
                  );
                })}
              </div>

              <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground pt-1">Animated Backgrounds</p>
              <div className="grid grid-cols-5 gap-2">
                {SECTION_BG_ANIMATED.map(id => {
                  const { label, component: Prev } = SECTION_BG[id as SectionBgId];
                  const active = cell.imageKey === id;
                  return (
                    <motion.button
                      key={id}
                      whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        const cells = homeContent.bento.cells.map((c, i) =>
                          i === ci ? { ...c, imageKey: id } : c
                        ) as HomeContent["bento"]["cells"];
                        setHomeContent(c => ({ ...c, bento: { ...c.bento, cells } }));
                      }}
                      className="flex flex-col items-center gap-1.5 bg-transparent border-none p-0 cursor-pointer"
                    >
                      <div className="relative w-full overflow-hidden rounded border-2 transition-all duration-200"
                        style={{ height: 52, borderColor: active ? "var(--glow-color,#00d4ff)" : "#2a2a2a", boxShadow: active ? "0 0 10px 1px rgba(0,212,255,0.3)" : "none" }}>
                        <div style={{ position: "absolute", inset: 0 }}><Prev /></div>
                        {!active && <div className="absolute inset-0 bg-black/40 pointer-events-none" />}
                        {active && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                            <svg width="8" height="6" viewBox="0 0 8 6" fill="none"><path d="M1 3L3 5L7 1" stroke="#000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </div>
                        )}
                      </div>
                      <span className="text-[9px] font-mono uppercase tracking-widest" style={{ color: active ? "var(--glow-color,#00d4ff)" : "#555" }}>{label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Featured Products Section ─────────────────────────────────── */}
      <div className="card-dark p-6 space-y-5">
        <div>
          <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
            Featured Products Section
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Change the section name and choose which products to display.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Section Heading</label>
            <input
              className="input-dark w-full"
              value={homeContent.featured.heading}
              onChange={e => setHomeContent(c => ({ ...c, featured: { ...c.featured, heading: e.target.value } }))}
              placeholder="New Acquisitions"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Section Subheading</label>
            <input
              className="input-dark w-full"
              value={homeContent.featured.subheading}
              onChange={e => setHomeContent(c => ({ ...c, featured: { ...c.featured, subheading: e.target.value } }))}
              placeholder="LATEST HARDWARE DROPS"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Products to Display</label>
          <select
            className="input-dark w-full"
            value={homeContent.featured.filter}
            onChange={e => setHomeContent(c => ({ ...c, featured: { ...c.featured, filter: e.target.value as FeaturedFilter } }))}
          >
            <option value="newest">Latest Drops — most recently added products</option>
            <option value="discounted">On Sale — products with a discount, sorted by biggest % off</option>
            <option value="premium">Premium Picks — highest priced products first</option>
            <option value="budget">Budget Finds — most affordable products first</option>
            <option value="featured">Staff Picks — products with a badge label</option>
            <option value="complete-builds">Complete Builds — pre-built PCs and gaming systems</option>
          </select>
          <p className="text-xs text-muted-foreground/60 font-mono">Up to 9 products are shown.</p>
        </div>
      </div>

      {/* ── Stat Strip ──────────────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-5">
        <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
          Stat Strip — 4 Statistics
        </h3>
        <p className="text-xs text-muted-foreground font-mono">
          Each stat animates from 0 to the target value with a count-up animation.
          Use <code className="bg-black/30 px-1 rounded">suffix</code> for units (e.g. <code className="bg-black/30 px-1 rounded">+</code>, <code className="bg-black/30 px-1 rounded">%</code>, <code className="bg-black/30 px-1 rounded">-Year</code>).
        </p>

        <div className="space-y-3">
          {homeContent.stats.map((stat, i) => (
            <div key={i} className="grid grid-cols-[1fr_100px_1fr] gap-3 items-end">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Stat {i + 1} — Label</label>
                <input
                  className="input-dark w-full"
                  value={stat.label}
                  onChange={e => {
                    const stats = homeContent.stats.map((s, j) =>
                      j === i ? { ...s, label: e.target.value } : s
                    ) as HomeContent["stats"];
                    setHomeContent(c => ({ ...c, stats }));
                  }}
                  placeholder="e.g. Units Deployed"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Target</label>
                <input
                  type="number"
                  className="input-dark w-full"
                  value={stat.target}
                  onChange={e => {
                    const stats = homeContent.stats.map((s, j) =>
                      j === i ? { ...s, target: Number(e.target.value) || 0 } : s
                    ) as HomeContent["stats"];
                    setHomeContent(c => ({ ...c, stats }));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-widest text-muted-foreground">Suffix</label>
                <input
                  className="input-dark w-full"
                  value={stat.suffix}
                  onChange={e => {
                    const stats = homeContent.stats.map((s, j) =>
                      j === i ? { ...s, suffix: e.target.value } : s
                    ) as HomeContent["stats"];
                    setHomeContent(c => ({ ...c, stats }));
                  }}
                  placeholder="e.g. + or %"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 bg-black/40 border border-border/30 rounded-md px-6 py-4">
          <div className="grid grid-cols-4 gap-4 text-center">
            {homeContent.stats.map((s, i) => (
              <div key={i}>
                <div className="font-heading font-black text-xl text-primary">
                  {s.target.toLocaleString()}{s.suffix}
                </div>
                <div className="text-xs text-muted-foreground font-mono mt-1">{s.label}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3 font-mono text-center">← Live stats preview (no animation)</p>
        </div>
      </div>

      {/* ── Navbar Appearance ──────────────────────────────────────── */}
      <div className="card-dark p-6 space-y-6">
        <div>
          <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm">
            Navbar Appearance
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Control background opacity and blur for both navbar states. Changes apply instantly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Top opacity */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Top Opacity
              </label>
              <span className="font-mono text-sm text-primary font-bold">
                {homeContent.navbar.topOpacity}%
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
              Background transparency when the page is at the very top.
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={homeContent.navbar.topOpacity}
              onChange={e => {
                const updated = { ...homeContent, navbar: { ...homeContent.navbar, topOpacity: Number(e.target.value) } };
                setHomeContent(updated);
                saveHomeContent(updated);
              }}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>0% — invisible</span>
              <span>100% — solid</span>
            </div>
          </div>

          {/* Scrolled opacity */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Scrolled Opacity
              </label>
              <span className="font-mono text-sm text-primary font-bold">
                {homeContent.navbar.scrolledOpacity}%
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
              Background transparency once the user has scrolled down the page.
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={homeContent.navbar.scrolledOpacity}
              onChange={e => {
                const updated = { ...homeContent, navbar: { ...homeContent.navbar, scrolledOpacity: Number(e.target.value) } };
                setHomeContent(updated);
                saveHomeContent(updated);
              }}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>0% — invisible</span>
              <span>100% — solid</span>
            </div>
          </div>

          {/* Blur amount */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Blur Amount
              </label>
              <span className="font-mono text-sm text-primary font-bold">
                {homeContent.navbar.blurAmount}px
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
              Frosted-glass blur intensity applied to the navbar backdrop.
            </p>
            <input
              type="range"
              min={0}
              max={32}
              step={1}
              value={homeContent.navbar.blurAmount}
              onChange={e => {
                const updated = { ...homeContent, navbar: { ...homeContent.navbar, blurAmount: Number(e.target.value) } };
                setHomeContent(updated);
                saveHomeContent(updated);
              }}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>0px — no blur</span>
              <span>32px — heavy</span>
            </div>
          </div>
        </div>

        {/* Toggle row — Remove Background / Remove Backdrop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/30">
          {/* Remove Background */}
          <button
            type="button"
            onClick={() => {
              const updated = { ...homeContent, navbar: { ...homeContent.navbar, hideBackground: !homeContent.navbar.hideBackground } };
              setHomeContent(updated);
              saveHomeContent(updated);
            }}
            className={[
              "flex items-center justify-between px-4 py-3 rounded-md border transition-all duration-200 text-left",
              homeContent.navbar.hideBackground
                ? "border-primary/60 bg-primary/10 text-primary"
                : "border-border/40 bg-background/30 text-muted-foreground hover:border-border/70",
            ].join(" ")}
          >
            <div>
              <p className="font-mono text-xs uppercase tracking-widest font-bold">Remove Background</p>
              <p className="font-mono text-[10px] mt-0.5 opacity-70">Force fully transparent fill in all scroll states</p>
            </div>
            <div className={[
              "w-8 h-4 rounded-full transition-all duration-200 relative shrink-0 ml-3",
              homeContent.navbar.hideBackground ? "bg-primary" : "bg-muted-foreground/30",
            ].join(" ")}>
              <div className={[
                "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all duration-200",
                homeContent.navbar.hideBackground ? "left-[18px]" : "left-0.5",
              ].join(" ")} />
            </div>
          </button>

          {/* Remove Backdrop */}
          <button
            type="button"
            onClick={() => {
              const updated = { ...homeContent, navbar: { ...homeContent.navbar, hideBackdrop: !homeContent.navbar.hideBackdrop } };
              setHomeContent(updated);
              saveHomeContent(updated);
            }}
            className={[
              "flex items-center justify-between px-4 py-3 rounded-md border transition-all duration-200 text-left",
              homeContent.navbar.hideBackdrop
                ? "border-primary/60 bg-primary/10 text-primary"
                : "border-border/40 bg-background/30 text-muted-foreground hover:border-border/70",
            ].join(" ")}
          >
            <div>
              <p className="font-mono text-xs uppercase tracking-widest font-bold">Remove Backdrop</p>
              <p className="font-mono text-[10px] mt-0.5 opacity-70">Disable the frosted-glass blur layer behind the navbar</p>
            </div>
            <div className={[
              "w-8 h-4 rounded-full transition-all duration-200 relative shrink-0 ml-3",
              homeContent.navbar.hideBackdrop ? "bg-primary" : "bg-muted-foreground/30",
            ].join(" ")}>
              <div className={[
                "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all duration-200",
                homeContent.navbar.hideBackdrop ? "left-[18px]" : "left-0.5",
              ].join(" ")} />
            </div>
          </button>
        </div>

        {/* Live preview strip */}
        <div className="mt-2 rounded-md overflow-hidden border border-border/40">
          <div
            className="h-12 flex items-center px-4 gap-3 transition-all duration-300"
            style={{
              backgroundColor: homeContent.navbar.hideBackground
                ? "transparent"
                : `rgba(10,10,10,${homeContent.navbar.topOpacity / 100})`,
              backdropFilter: homeContent.navbar.hideBackdrop
                ? "none"
                : `blur(${homeContent.navbar.blurAmount}px)`,
            }}
          >
            <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest">At top</span>
            <div className="h-2 w-16 rounded bg-primary/30" />
            <div className="h-2 w-10 rounded bg-muted-foreground/30" />
            <div className="h-2 w-12 rounded bg-muted-foreground/30" />
          </div>
          <div
            className="h-12 flex items-center px-4 gap-3 border-t border-border/30 transition-all duration-300"
            style={{
              backgroundColor: homeContent.navbar.hideBackground
                ? "transparent"
                : `rgba(10,10,10,${homeContent.navbar.scrolledOpacity / 100})`,
              backdropFilter: homeContent.navbar.hideBackdrop
                ? "none"
                : `blur(${homeContent.navbar.blurAmount}px)`,
            }}
          >
            <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest">Scrolled</span>
            <div className="h-2 w-16 rounded bg-primary/30" />
            <div className="h-2 w-10 rounded bg-muted-foreground/30" />
            <div className="h-2 w-12 rounded bg-muted-foreground/30" />
          </div>
        </div>
      </div>

      {/* ── Atmospheric Controls ───────────────────────────────────── */}
      <div className="card-dark p-6 space-y-6">

        {/* Header + toggle row */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-heading font-bold text-base tracking-wide text-primary uppercase text-sm flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Atmospheric Controls
            </h3>
            <p className="text-xs text-muted-foreground font-mono mt-1">
              Ambient glow breathing effect beneath the navbar. Reactive to the site's primary color.
            </p>
          </div>

          {/* ON / OFF toggle */}
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              const next: AmbientConfig = { ...ambientConfig, enabled: !ambientConfig.enabled };
              setAmbientConfig(next);
              if (!next.enabled) {
                toast({
                  title: "[!] STEALTH MODE ACTIVE",
                  description: "AMBIENT UPLINK TERMINATED",
                  variant: "destructive",
                });
              }
            }}
            className={[
              "flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-mono font-bold uppercase tracking-widest border transition-all duration-200 shrink-0",
              ambientConfig.enabled
                ? "border-primary/60 bg-primary/10 text-primary shadow-[0_0_12px_rgba(0,240,255,0.2)]"
                : "border-border/40 bg-transparent text-muted-foreground hover:border-border",
            ].join(" ")}
          >
            {ambientConfig.enabled
              ? <><Zap className="w-3.5 h-3.5" /> UPLINK ACTIVE</>
              : <><ZapOff className="w-3.5 h-3.5" /> OFFLINE</>
            }
          </motion.button>
        </div>

        {/* ── NEURAL REACTION MODE toggle ───────────────────────────── */}
        <div className={`transition-opacity duration-300 ${ambientConfig.enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}>
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setNeuralReactionMode(!neuralReactionMode)}
            className={[
              "w-full flex items-center justify-between px-4 py-3 rounded-md border transition-all duration-200 text-left",
              neuralReactionMode
                ? "border-primary/60 bg-primary/10 shadow-[0_0_14px_rgba(0,240,255,0.12)]"
                : "border-border/40 bg-background/30 hover:border-border/70",
            ].join(" ")}
          >
            <div className="flex items-center gap-3">
              <Brain className={`w-4 h-4 shrink-0 ${neuralReactionMode ? "text-primary" : "text-muted-foreground"}`} />
              <div>
                <p className={`font-mono text-xs uppercase tracking-widest font-bold ${neuralReactionMode ? "text-primary" : "text-muted-foreground"}`}>
                  Neural Reaction Mode
                </p>
                <p className="font-mono text-[10px] mt-0.5 text-muted-foreground opacity-80">
                  {neuralReactionMode
                    ? "Absorbing image colors — glow shifts with product visuals on screen"
                    : "Static — glow locked to Interface Color Profile"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 ml-4">
              {/* Live color swatch — shows the current glow color */}
              {neuralReactionMode && (
                <div
                  className="w-4 h-4 rounded-full border border-white/20 transition-all duration-700"
                  style={{ backgroundColor: currentGlowColor }}
                />
              )}
              <div className={[
                "w-8 h-4 rounded-full transition-all duration-200 relative",
                neuralReactionMode ? "bg-primary" : "bg-muted-foreground/30",
              ].join(" ")}>
                <div className={[
                  "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all duration-200",
                  neuralReactionMode ? "left-[18px]" : "left-0.5",
                ].join(" ")} />
              </div>
            </div>
          </motion.button>
        </div>

        {/* Sliders */}
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 transition-opacity duration-300 ${ambientConfig.enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}>

          {/* Intensity */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Intensity
              </label>
              <span className="font-mono text-sm text-primary font-bold">
                {ambientConfig.intensity}%
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
              Glow brightness at peak of each breath cycle.
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={ambientConfig.intensity}
              onChange={e =>
                setAmbientConfig({ ...ambientConfig, intensity: Number(e.target.value) })
              }
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>0% — dim</span>
              <span>100% — blazing</span>
            </div>
          </div>

          {/* Pulse speed */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Pulse Speed
              </label>
              <span className="font-mono text-sm text-primary font-bold">
                {pulseSpeedToDuration(ambientConfig.pulseSpeed)}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">
              Breathing cycle duration — lower is a slow meditative pulse, higher is rapid.
            </p>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={ambientConfig.pulseSpeed}
              onChange={e =>
                setAmbientConfig({ ...ambientConfig, pulseSpeed: Number(e.target.value) })
              }
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
              <span>0 — slow breath</span>
              <span>100 — rapid pulse</span>
            </div>
          </div>
        </div>

        {/* Live miniature preview */}
        <div className="mt-1 rounded-md overflow-visible border border-border/40 relative h-14 flex items-center px-5 gap-3"
          style={{ backgroundColor: `rgba(10,10,10,${homeContent.navbar.scrolledOpacity / 100})` }}
        >
          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest z-10">Navbar preview</span>
          <div className="h-2 w-16 rounded bg-primary/30 z-10" />
          <div className="h-2 w-10 rounded bg-muted-foreground/20 z-10" />

          {/* Animated glow line preview */}
          {ambientConfig.enabled && (
            <div
              className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full pointer-events-none"
              style={{
                background: `linear-gradient(90deg, transparent 0%, var(--glow-color) 25%, hsl(var(--primary)) 50%, var(--glow-color) 75%, transparent 100%)`,
                animation: `ambient-breathe ${pulseSpeedToDuration(ambientConfig.pulseSpeed)} ease-in-out infinite`,
                "--ambient-opacity": String(ambientConfig.intensity / 100),
              } as React.CSSProperties}
            />
          )}
        </div>
      </div>

      {/* ── Reset to defaults ─────────────────────────────────────── */}
      <div className="flex justify-end">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            if (!confirm("Reset all home content to factory defaults?")) return;
            const defaultContent = structuredClone(DEFAULT_HOME_CONTENT);
            setHomeContent(defaultContent);
            saveHomeContent(defaultContent);
            toast({ title: "Reset to defaults", description: "Home content restored." });
          }}
          className="text-xs font-mono text-muted-foreground hover:text-destructive border border-border/30 hover:border-destructive/40 px-4 py-2 rounded-md transition-colors"
        >
          Reset to Defaults
        </motion.button>
      </div>
    </motion.div>
  );
}
