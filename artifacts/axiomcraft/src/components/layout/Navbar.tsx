/**
 * Navbar — fixed top navigation bar for AxiomCraft.
 *
 * Responsibilities:
 *  - Logo wordmark + icon
 *  - Desktop navigation: Home, Hardware dropdown, Tools dropdown, Contact,
 *    role-gated Dashboard / My Branch links
 *  - Right-side actions: search button, Deals badge, UserMenu, cart icon,
 *    mobile hamburger toggle
 *  - Keyboard shortcut: ⌘K / Ctrl+K opens the search modal
 *  - Frosted-glass backdrop when scrolled past 20 px
 *
 * Sub-components (same file — small enough to stay co-located):
 *   DropdownMenu   — hover/click dropdown with animated panel
 *   UserMenu       — authenticated user avatar + popup profile menu
 *
 * Extracted to separate files:
 *   SearchModal    — full-screen command palette overlay
 *   MobileMenu     — full-screen slide-in mobile navigation
 */

import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ShoppingCart, Menu, X, Cpu, ChevronDown, User, Search,
  Crown, Tag, Wrench, ArrowRight, LogOut, Heart,
  Layers, Building2, SlidersHorizontal,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useCartManager } from "@/hooks/use-cart-manager";
import { useUserStore, TIER_CONFIG, isOwner, isManager, type Tier } from "@/store/user-store";
import { SearchModal } from "@/components/nav/SearchModal";
import { MobileMenu  } from "@/components/nav/MobileMenu";
import { CurrencySelector } from "@/components/CurrencySelector";
import { useThemeStore, VIBE_THEMES, type VibeTheme } from "@/stores/theme-store";
import { useNexusStore, type NexusStatus } from "@/stores/nexus-store";
import { useHomeContent } from "@/hooks/use-home-content";
import { useAmbientConfig, pulseSpeedToDuration } from "@/hooks/use-ambient-config";
import { useNeuralColorStore, extractDominantColors, hexToRgbParts } from "@/stores/neural-color-store";

/* ─── DATA STATUS DOT ───────────────────────────────────────────────────── */
const STATUS_META: Record<NexusStatus, { color: string; label: string; pulse: boolean }> = {
  idle:    { color: "bg-muted-foreground", label: "IDLE",          pulse: false },
  loading: { color: "bg-yellow-400",       label: "LOADING",        pulse: true  },
  remote:  { color: "bg-green-400",        label: "REMOTE API",     pulse: false },
  cache:   { color: "bg-yellow-400",       label: "REMOTE CACHE",   pulse: true  },
  local:   { color: "bg-destructive",      label: "LOCAL CORE",     pulse: false },
};

function DataStatusDot() {
  const { status } = useNexusStore();
  const meta = STATUS_META[status];
  return (
    <div
      className="hidden md:flex items-center gap-1.5 cursor-default"
      title={`DATA SOURCE: ${meta.label}`}
    >
      <span className={`w-2 h-2 rounded-full ${meta.color} ${meta.pulse ? "animate-pulse" : ""}`} />
    </div>
  );
}

/* ─── NAVIGATION DATA ────────────────────────────────────────────────────── */

const HARDWARE_LINKS = [
  { label: "GPUs",         href: "/products?category=gpus",         desc: "Graphics processing units"   },
  { label: "CPUs",         href: "/products?category=cpus",         desc: "Processors & cores"          },
  { label: "Motherboards", href: "/products?category=motherboards",  desc: "System foundations"          },
  { label: "Memory",       href: "/products?category=memory",        desc: "DDR5 & high-speed RAM"       },
  { label: "Storage",      href: "/products?category=storage",       desc: "NVMe & SSDs"                 },
  { label: "PSUs",         href: "/products?category=psus",          desc: "Power supplies"              },
  { label: "All Hardware", href: "/products",                        desc: "Browse full catalog"         },
];

/* ─── SUB-COMPONENTS ────────────────────────────────────────────────────── */

/**
 * DropdownMenu — generic hover + click dropdown wrapper.
 *
 * Opens on mouseenter, closes on mouseleave or external click.
 * Renders an animated panel below the trigger button.
 */
function DropdownMenu({
  children,
  label,
  icon: Icon,
}: {
  children: React.ReactNode;
  label: string;
  icon?: React.ElementType;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openMenu = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setIsOpen(true);
  };

  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => setIsOpen(false), 180);
  };

  /* Close when clicking outside this component */
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  /* Cleanup timer on unmount */
  useEffect(() => {
    return () => { if (closeTimer.current) clearTimeout(closeTimer.current); };
  }, []);

  return (
    /* ===== Dropdown Menu Start ===== */
    <div ref={containerRef} className="relative">
      {/* ── Dropdown Trigger Button ── */}
      <button
        onMouseEnter={openMenu}
        onMouseLeave={scheduleClose}
        onClick={() => setIsOpen((prev) => !prev)}
        className="navbar-dropdown-trigger"
      >
        {Icon && <Icon className="w-4 h-4" />}
        {label}
        <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-3.5 h-3.5" />
        </motion.span>
      </button>

      {/* ── Animated Dropdown Panel ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={  { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            onMouseEnter={openMenu}
            onMouseLeave={scheduleClose}
            className="navbar-dropdown-panel"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    /* ===== Dropdown Menu End ===== */
  );
}

/* ─── VIBE PICKER SECTION (shared between logged-in/out popup) ──────────── */
function VibePickerSection({ onClose }: { onClose: () => void }) {
  const { theme, setTheme } = useThemeStore();
  const themes = Object.keys(VIBE_THEMES) as VibeTheme[];
  return (
    <div className="px-4 py-3 border-t border-border/50">
      <p className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground mb-2">Interface Color Profile</p>
      <div className="flex items-center gap-2">
        {themes.map((t) => (
          <button
            key={t}
            onClick={() => { setTheme(t); onClose(); }}
            title={VIBE_THEMES[t].label}
            className={`w-5 h-5 rounded-full border-2 transition-all hover:scale-110 ${
              theme === t ? "border-white scale-125 shadow-[0_0_8px_currentColor]" : "border-transparent opacity-60 hover:opacity-100"
            }`}
            style={{ backgroundColor: VIBE_THEMES[t].hex }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * UserMenu — authenticated user avatar + popup profile/links menu.
 *
 * Shows a User icon that opens a dropdown for both logged-in and logged-out users.
 * Logged-out: Sign In link + Interface Color Profile vibe picker.
 * Logged-in: Profile info, links, vibe picker, sign out.
 */
function UserMenu() {
  const { user, logout } = useUserStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  /* Close on route change */
  useEffect(() => { setIsOpen(false); }, [location.pathname]);

  /* Close on outside click */
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  /* ── Logged-out state: mini dropdown with Sign In + Vibe Picker ── */
  if (!user) {
    return (
      <div ref={containerRef} className="relative">
        <button
          onClick={() => setIsOpen((prev) => !prev)}
          className="navbar-icon-button"
          aria-label="Account"
        >
          <User className="w-5 h-5" />
        </button>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="navbar-user-popup"
            >
              <div className="px-4 py-3">
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">Operator Access</p>
                <Link
                  to="/account"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 w-full px-3 py-2 font-mono text-xs uppercase tracking-wider border border-primary/50 text-primary hover:bg-primary/10 transition-colors rounded-sm"
                >
                  <User className="w-3.5 h-3.5" /> Sign In / Register
                </Link>
              </div>
              <VibePickerSection onClose={() => setIsOpen(false)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const tierConfig = TIER_CONFIG[user.tier as Tier];

  return (
    /* ===== User Menu Start ===== */
    <div ref={containerRef} className="relative">
      {/* ── Avatar / Username Trigger ── */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className={`navbar-user-trigger ${tierConfig.color}`}
      >
        <User className="w-5 h-5" />
      </button>

      {/* ── Profile Popup ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={  { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="navbar-user-popup"
          >
            {/* User summary header */}
            <div className="navbar-user-popup-header">
              <p className="navbar-user-popup-name">{user.username}</p>
              <p className="navbar-user-popup-email">{user.email}</p>
              <span className={`navbar-user-popup-tier ${tierConfig.color}`}>
                {tierConfig.label} Operator
              </span>
            </div>

            {/* Standard account links */}
            <Link to="/account"  onClick={() => setIsOpen(false)} className="navbar-popup-link">
              <User  className="w-4 h-4 text-muted-foreground" /> My Profile
            </Link>
            <Link to="/wishlist" onClick={() => setIsOpen(false)} className="navbar-popup-link">
              <Heart className="w-4 h-4 text-muted-foreground" /> Wishlist
            </Link>

            {/* Role-gated links */}
            {isOwner(user) && (
              <>
                <Link to="/dashboard" onClick={() => setIsOpen(false)} className="navbar-popup-link navbar-popup-link--role">
                  <Layers className="w-4 h-4" /> Owner Dashboard
                </Link>
                <Link to="/admin/gateways" onClick={() => setIsOpen(false)} className="navbar-popup-link navbar-popup-link--role">
                  <SlidersHorizontal className="w-4 h-4" /> Gateway Settings
                </Link>
              </>
            )}
            {isManager(user) && (
              <Link to="/manager"   onClick={() => setIsOpen(false)} className="navbar-popup-link navbar-popup-link--role">
                <Building2 className="w-4 h-4" /> Manager Panel
              </Link>
            )}
            {user.tier === "platinum" && (
              <Link to="/platinum"  onClick={() => setIsOpen(false)} className="navbar-popup-link navbar-popup-link--role">
                <Crown     className="w-4 h-4" /> Platinum Vault
              </Link>
            )}

            {/* Interface Color Profile — Vibe Picker */}
            <VibePickerSection onClose={() => setIsOpen(false)} />

            {/* Sign out */}
            <button
              onClick={() => { logout(); setIsOpen(false); }}
              className="navbar-popup-sign-out"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    /* ===== User Menu End ===== */
  );
}

/* ─── MAIN EXPORT ────────────────────────────────────────────────────────── */

export function Navbar() {
  const location      = useLocation();
  const { itemCount } = useCartManager();
  const { user }      = useUserStore();
  const { theme }     = useThemeStore();
  const homeContent   = useHomeContent();
  const [ambientConfig] = useAmbientConfig();

  /* ── Neural Reaction Mode — global glow color store ─────────────────── */
  const { neuralReactionMode, currentGlowColor, setCurrentGlowColor } = useNeuralColorStore();

  const [isScrolled,     setIsScrolled]     = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isAtBottom,     setIsAtBottom]     = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen,     setSearchOpen]     = useState(false);

  /* ── Phase 3.2 — Kinetic scroll spike (+15 % intensity burst on scroll) ── */
  const [scrollSpike,    setScrollSpike]    = useState(0);
  const spikeCooldownRef = useRef<ReturnType<typeof setTimeout>>();

  /* ── Phase 3.4 — Halo pull X position (0–100, default 50 = center) ─────── */
  const [haloX, setHaloX] = useState(50);

  /* ── Phase 3.5 — Performance guard (freeze animation below 30 fps) ─────── */
  const [animFrozen, setAnimFrozen] = useState(false);
  const fpsRef = useRef({ frames: 0, lastTime: 0, lowFpsStreak: 0, rafId: 0 });

  /* Products page always forces solid background */
  const isProductsPage = location.pathname === "/products";
  const solidBg = isScrolled || isProductsPage;

  /* ── Phase 3.3 — Smart disable: cap glow at 30 % on product detail pages ─ */
  const isProductDetail = /^\/products\/[^/]/.test(location.pathname);

  /* ── Phase 3.2+3 — Effective ambient opacity with spike + cap applied ───── */
  const baseIntensity    = isProductDetail
    ? Math.min(ambientConfig.intensity, 30)
    : ambientConfig.intensity;
  const spikedOpacity    = Math.min(100, baseIntensity + scrollSpike) / 100;

  /* ── Neural: sync currentGlowColor ← theme when reaction mode is OFF ─── */
  useEffect(() => {
    if (!neuralReactionMode) {
      setCurrentGlowColor(VIBE_THEMES[theme]?.hex ?? "#00F0FF");
    }
  }, [theme, neuralReactionMode]);

  /* ── Neural: IntersectionObserver — extract dominant color from images ─ */
  useEffect(() => {
    if (!neuralReactionMode || !ambientConfig.enabled) return;

    let currentSrc = "";
    const observer = new IntersectionObserver((entries) => {
      /* Pick the entry that is >40 % visible and closest to viewport center */
      const viewportCenterY = window.innerHeight / 2;
      const candidates = entries.filter(e => e.intersectionRatio >= 0.4);
      if (!candidates.length) return;

      const best = candidates.reduce((a, b) => {
        const aCy = a.boundingClientRect.top + a.boundingClientRect.height / 2;
        const bCy = b.boundingClientRect.top + b.boundingClientRect.height / 2;
        return Math.abs(aCy - viewportCenterY) < Math.abs(bCy - viewportCenterY) ? a : b;
      });

      const img = best.target as HTMLImageElement;
      const src = img.src || img.currentSrc;
      if (!src || src === currentSrc) return;
      currentSrc = src;

      extractDominantColor(src).then(hex => { if (hex) setCurrentGlowColor(hex); });
    }, { threshold: [0, 0.4, 0.6, 1] });

    const observe = () =>
      document.querySelectorAll<HTMLImageElement>("img[src]").forEach(img => observer.observe(img));
    observe();

    /* Pick up images added by React navigation */
    const mutation = new MutationObserver(observe);
    mutation.observe(document.body, { childList: true, subtree: true });

    return () => { observer.disconnect(); mutation.disconnect(); };
  }, [neuralReactionMode, ambientConfig.enabled, location.pathname]);

  /* Derive per-channel RGB from the live glow color (used for typed CSS vars) */
  const { r: accentR, g: accentG, b: accentB } = hexToRgbParts(currentGlowColor);
  const pulseSpeed = pulseSpeedToDuration(ambientConfig.pulseSpeed);

  /* Navbar appearance + ambient CSS custom properties */
  const { topOpacity, scrolledOpacity, blurAmount } = homeContent.navbar;
  const navbarCssVars = {
    /* ── Existing Phase 1–3 vars ── */
    "--navbar-top-opacity":      String(topOpacity / 100),
    "--navbar-scrolled-opacity": String(scrolledOpacity / 100),
    "--navbar-blur":             `${blurAmount}px`,
    "--ambient-opacity":         String(spikedOpacity),
    "--ambient-speed":           pulseSpeed,
    "--halo-x":                  String(haloX),
    /* ── v3.0.1 Aurora Bleed vars ── */
    "--glow-intensity":          String(ambientConfig.enabled ? spikedOpacity : 0),
    "--pulse-speed":             pulseSpeed,
    "--theme-accent":            currentGlowColor,
    "--theme-accent-rgb":        `${accentR}, ${accentG}, ${accentB}`,
    /* ── Typed channel vars: drive rgba() gradient + 1.2 s CSS interpolation ── */
    "--accent-r":                String(accentR),
    "--accent-g":                String(accentG),
    "--accent-b":                String(accentB),
    /* ── Override --glow-color on this element scope (drives .navbar-neural-halo) ── */
    "--glow-color":              currentGlowColor,
  } as React.CSSProperties;

  /* ── Phase 3.5 — FPS monitor: freeze breathing below sustained 30 fps ──── */
  useEffect(() => {
    if (!ambientConfig.enabled) { setAnimFrozen(false); return; }
    const fps = fpsRef.current;
    fps.frames = 0; fps.lastTime = performance.now(); fps.lowFpsStreak = 0;

    const measure = (now: number) => {
      fps.frames++;
      if (now - fps.lastTime >= 1000) {
        const measured = fps.frames / ((now - fps.lastTime) / 1000);
        fps.frames = 0;
        fps.lastTime = now;
        if (measured < 30) {
          fps.lowFpsStreak++;
          if (fps.lowFpsStreak >= 3) setAnimFrozen(true);
        } else {
          fps.lowFpsStreak = 0;
          setAnimFrozen(false);
        }
      }
      fps.rafId = requestAnimationFrame(measure);
    };
    fps.rafId = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(fps.rafId);
  }, [ambientConfig.enabled]);

  /* MODULE 1 — Smart scroll observer + Phase 3.2 kinetic spike ─────────── */
  useEffect(() => {
    const onScroll = () => {
      const y         = window.scrollY;
      const maxScroll = Math.max(document.body.scrollHeight - window.innerHeight, 1);

      const threshold = document.documentElement.scrollHeight * 0.1;
      setIsScrolled(y > threshold);
      const progress = Math.min(y / maxScroll, 1);
      setScrollProgress(progress);
      setIsAtBottom(progress >= 0.99);

      /* Phase 3.2 — Kinetic spike: burst +15 %, cool down in 1.2 s */
      if (ambientConfig.enabled) {
        setScrollSpike(15);
        clearTimeout(spikeCooldownRef.current);
        spikeCooldownRef.current = setTimeout(() => setScrollSpike(0), 1200);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(spikeCooldownRef.current);
    };
  }, [ambientConfig.enabled]);

  /* ⌘K / Ctrl+K keyboard shortcut to open search */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  /* Close mobile menu on route change */
  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]);

  const isActivePath = (path: string) => location.pathname === path;


  /* Helper: build nav-link class list
     Spice 5 — text-white at top, text-slate-300 when scrolled */
  const navLinkClass = (path: string) => [
    "navbar-nav-link",
    isActivePath(path) ? "navbar-nav-link--active" : "",
    !solidBg ? "navbar-nav-link--transparent-mode" : "navbar-nav-link--scrolled-mode",
    isActivePath(path) && !solidBg ? "navbar-nav-link--active-transparent" : "",
  ].filter(Boolean).join(" ");

  return (
    /* ===== Navbar Start ===== */
    <>
      {/* ── Search Command Palette ── */}
      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* ── Main Header Bar ── */}
      <header
        className={[
          "navbar-header",
          solidBg         ? "navbar-header--scrolled"   : "navbar-header--transparent",
          isAtBottom      ? "navbar-header--at-bottom"  : "",
          /* Phase 3.5 — Performance guard: freeze breathing, keep static glow */
          ambientConfig.enabled && animFrozen      ? "navbar-ambient--frozen" : "",
          /* Phase 3.3 — Product detail cap: force static 30 % opacity */
          ambientConfig.enabled && isProductDetail  ? "navbar-ambient--capped" : "",
          /* Home Editor toggles */
          homeContent.navbar.hideBackground         ? "navbar-header--no-bg"   : "",
          homeContent.navbar.hideBackdrop           ? "navbar-header--no-blur" : "",
        ].filter(Boolean).join(" ")}
        style={navbarCssVars}
      >
        {/* ── v3.0.1: Aurora Bleed — radial ellipse + 1px accent line ── */}
        {ambientConfig.enabled && (
          <div className="nav-ambient-glow" aria-hidden="true" />
        )}

        {/* ── Phase 2: Neural Halo — aurora bleed behind navbar content ── */}
        {ambientConfig.enabled && (
          <div className="navbar-neural-halo" aria-hidden="true" />
        )}

        {/* ── Phase 1: Atmospheric ambient glow line ── */}
        {ambientConfig.enabled && (
          <div className="navbar-ambient-glow" aria-hidden="true" />
        )}

        <div className="page-container">
          {/* MODULE 2 — Height locked at 5rem, never shrinks */}
          <div className="navbar-inner">

            {/* Spice 3 — Logo Stability: no scaling, pure glow only */}
            <Link
              to="/"
              className="navbar-logo"
              data-testid="link-home"
            >
              <div className="navbar-logo-icon-wrapper">
                <Cpu className="w-6 h-6 text-primary" />
              </div>
              <span className="navbar-logo-wordmark">
                AXIOM<span className="text-primary">CRAFT</span>
              </span>
            </Link>

            {/* ── Desktop Navigation (Spice 4/9 + Phase 3.4 halo pull on hover) ── */}
            <nav
              className="navbar-desktop-nav"
              aria-label="Main navigation"
              onMouseMove={ambientConfig.enabled ? (e) => {
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                setHaloX(Math.max(10, Math.min(90, x)));
              } : undefined}
              onMouseLeave={ambientConfig.enabled ? () => setHaloX(50) : undefined}
            >
              <Link to="/" className={navLinkClass("/")}>Home</Link>

              {/* Hardware dropdown */}
              <DropdownMenu label="Hardware">
                <div className="navbar-dropdown-grid">
                  {HARDWARE_LINKS.map((link) => (
                    <Link key={link.href} to={link.href} className="navbar-dropdown-item">
                      <span className="navbar-dropdown-item-label">{link.label}</span>
                      <span className="navbar-dropdown-item-desc">{link.desc}</span>
                    </Link>
                  ))}
                </div>
              </DropdownMenu>

              {/* Tools dropdown */}
              <DropdownMenu label="Tools">
                <Link to="/build"   className="navbar-dropdown-item-icon">
                  <Wrench    className="w-4 h-4 text-primary shrink-0" />
                  <div><p className="navbar-dropdown-item-label">PC Builder</p><p className="navbar-dropdown-item-desc">Configure your rig</p></div>
                </Link>
                <Link to="/compare" className="navbar-dropdown-item-icon">
                  <ArrowRight className="w-4 h-4 text-primary shrink-0" />
                  <div><p className="navbar-dropdown-item-label">Compare</p><p className="navbar-dropdown-item-desc">Side-by-side specs</p></div>
                </Link>
                <Link to="/deals"   className="navbar-dropdown-item-icon">
                  <Tag        className="w-4 h-4 text-destructive shrink-0" />
                  <div><p className="navbar-dropdown-item-label">Deals</p><p className="navbar-dropdown-item-desc">Discounted hardware</p></div>
                </Link>
              </DropdownMenu>

              <Link to="/contact" className={navLinkClass("/contact")}>Contact</Link>

              {/* Dev Mode dropdown — owner only */}
              {isOwner(user) && (
                <DropdownMenu label="Dev Mode">
                  <Link to="/dashboard" className="navbar-dropdown-item-icon">
                    <Layers className="w-4 h-4 text-primary shrink-0" />
                    <div><p className="navbar-dropdown-item-label">Dashboard</p><p className="navbar-dropdown-item-desc">Owner control panel</p></div>
                  </Link>
                  <Link to="/admin/gateways" className="navbar-dropdown-item-icon">
                    <SlidersHorizontal className="w-4 h-4 text-primary shrink-0" />
                    <div><p className="navbar-dropdown-item-label">Gateways</p><p className="navbar-dropdown-item-desc">Provider switchboard</p></div>
                  </Link>
                </DropdownMenu>
              )}
              {isManager(user) && (
                <Link
                  to="/manager"
                  className={`navbar-role-link ${isActivePath("/manager") ? "navbar-role-link--active" : ""}`}
                >
                  <Building2 className="w-3.5 h-3.5" /> My Branch
                </Link>
              )}
            </nav>

            {/* ── Right-Side Action Cluster ── */}
            <div className="navbar-actions">
              <button onClick={() => setSearchOpen(true)} className="navbar-search-button" aria-label="Search">
                <Search className="w-3.5 h-3.5 group-hover:text-primary transition-colors" />
                <span className="navbar-search-placeholder">Search...</span>
                <kbd className="navbar-search-kbd">⌘K</kbd>
              </button>
              <button onClick={() => setSearchOpen(true)} className="md:hidden navbar-icon-button" aria-label="Search">
                <Search className="w-5 h-5" />
              </button>
              <DataStatusDot />
              <div className="hidden md:block">
                <CurrencySelector />
              </div>
              <UserMenu />
              <Link to="/cart" className="navbar-icon-button relative" data-testid="link-cart">
                <ShoppingCart className="w-5 h-5" />
                <AnimatePresence>
                  {itemCount > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="navbar-cart-badge"
                    >
                      {itemCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>
              <button
                className="lg:hidden navbar-icon-button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                data-testid="button-mobile-menu"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>

          </div>
        </div>

        {/* Spice 7 — Scroll progress bar (1px, grows as page scrolls) */}
        <div
          className="navbar-progress-bar"
          style={{ width: `${scrollProgress * 100}%` }}
          aria-hidden="true"
        />
      </header>

      {/* ── Mobile Slide-In Navigation ── */}
      <MobileMenu
        isOpen={mobileMenuOpen}
        user={user}
        onOpenSearch={() => { setMobileMenuOpen(false); setSearchOpen(true); }}
      />
    </>
    /* ===== Navbar End ===== */
  );
}
