/**
 * HeroSection — full-viewport cinematic opener for the AxiomCraft homepage.
 *
 * All copy is now driven by useHomeContent() so the admin can edit it
 * live from the Dashboard → Home Editor tab.
 *
 * Headline rendering:
 *  - headlineLine1 is split word-by-word, each animated separately
 *  - headlineAccent is appended as the final word with the gradient class
 *  - All existing parallax / scan-line / orb / mouse-spring effects unchanged
 */

import { Link } from "react-router-dom";
import {
  motion,
  useScroll,
  useTransform,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { Zap, ArrowRight } from "lucide-react";
import { useRef } from "react";
import { useHomeContent } from "@/hooks/use-home-content";
import { HERO_BACKGROUNDS, type HeroBgId } from "@/components/hero-backgrounds";

/* ─── SUB-COMPONENTS ────────────────────────────────────────────────────── */

function HeroScanLine() {
  return (
    <motion.div
      className="hero-scan-line"
      animate={{ top: ["0%", "100%", "0%"] }}
      transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
    />
  );
}

function HeroAmbientOrb({
  left, top, size, animDelay,
}: {
  left: string; top: string; size: number; animDelay: number;
}) {
  return (
    <motion.div
      className="hero-ambient-orb"
      style={{ left, top, width: size, height: size }}
      animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
      transition={{ duration: 5 + animDelay, repeat: Infinity, delay: animDelay, ease: "easeInOut" }}
    />
  );
}

/* ─── MAIN EXPORT ────────────────────────────────────────────────────────── */

export function HeroSection() {
  const { hero } = useHomeContent();

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const bgParallaxY       = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const bgParallaxOpacity = useTransform(scrollYProgress, [0, 0.8], [0.35, 0]);
  const headlineParallaxY = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);

  const rawMouseX = useMotionValue(0);
  const rawMouseY = useMotionValue(0);
  const springX = useSpring(rawMouseX, { stiffness: 60, damping: 20 });
  const springY = useSpring(rawMouseY, { stiffness: 60, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    rawMouseX.set((e.clientX - rect.left - rect.width / 2) * 0.02);
    rawMouseY.set((e.clientY - rect.top - rect.height / 2) * 0.02);
  };

  /* Resolve animated background */
  const bgId  = (hero.heroBg || "gpu-fan") as HeroBgId;
  const BgComp = (HERO_BACKGROUNDS[bgId] ?? HERO_BACKGROUNDS["gpu-fan"]).component;

  /* Split plain line into words, then append the accent word */
  const plainWords  = (hero.headlineLine1 || "").split(/\s+/).filter(Boolean);
  const accentWord  = hero.headlineAccent || "";
  const allWords    = [...plainWords, accentWord];

  return (
    <section ref={sectionRef} className="hero-section" onMouseMove={handleMouseMove}>

      <motion.div style={{ y: bgParallaxY }} className="hero-bg-layer">
        <motion.div style={{ opacity: bgParallaxOpacity }} className="hero-bg-image">
          <BgComp />
        </motion.div>
        <div className="hero-bg-gradient-fade" />
      </motion.div>

      <HeroAmbientOrb left="10%" top="20%" size={400} animDelay={0} />
      <HeroAmbientOrb left="70%" top="60%" size={300} animDelay={2} />
      <HeroAmbientOrb left="85%" top="10%" size={200} animDelay={1.5} />
      <HeroScanLine />
      <div className="hero-grid-overlay" />

      <div className="page-container relative z-10 w-full">
        <motion.div style={{ y: headlineParallaxY }}>

          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="hero-status-badge"
          >
            <motion.div
              animate={{ scale: [1, 1.4, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <Zap className="w-4 h-4 text-primary" />
            </motion.div>
            <span className="hero-status-badge-text">{hero.badgeText}</span>
          </motion.div>

          {/* Animated Headline — word by word */}
          <h1 className="hero-headline">
            {allWords.map((word, index) => {
              const isAccent = index === allWords.length - 1 && accentWord !== "";
              return (
                <span key={index} className="hero-headline-word-wrapper">
                  <motion.span
                    className={isAccent ? "hero-headline-word hero-headline-word--accent" : "hero-headline-word"}
                    initial={{ y: "110%", opacity: 0 }}
                    animate={{ y: "0%", opacity: 1 }}
                    transition={{ duration: 0.7, delay: 0.3 + index * 0.15, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {word}
                  </motion.span>
                </span>
              );
            })}
          </h1>

          {/* Sub-headline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.75 }}
            className="hero-subline"
          >
            {hero.subline}
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="hero-cta-group"
          >
            <Link to="/products">
              <motion.button
                whileHover={{ scale: 1.04, boxShadow: "0 0 30px var(--glow-40)" }}
                whileTap={{ scale: 0.97 }}
                style={{ x: springX, y: springY }}
                className="btn-primary"
              >
                {hero.primaryCta}
                <motion.span
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                >
                  <ArrowRight className="w-4 h-4" />
                </motion.span>
              </motion.button>
            </Link>

            <Link to="/products?category=gpus">
              <motion.button
                whileHover={{ scale: 1.04, borderColor: "var(--glow-color)", color: "var(--glow-color)" }}
                whileTap={{ scale: 0.97 }}
                className="btn-ghost"
              >
                {hero.secondaryCta}
              </motion.button>
            </Link>
          </motion.div>
        </motion.div>
      </div>

      <motion.div
        className="hero-scroll-indicator"
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="hero-scroll-indicator-line" />
        <span className="hero-scroll-indicator-label">Scroll</span>
      </motion.div>
    </section>
  );
}
