/**
 * StatStripSection — four animated count-up statistics.
 * All stat data is now driven by useHomeContent() so the admin
 * can edit values from Dashboard → Home Editor.
 * All count-up animation logic is unchanged.
 */

import { motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useHomeContent } from "@/hooks/use-home-content";

/* ─── SUB-COMPONENTS ────────────────────────────────────────────────────── */

function CountUpStat({
  target, suffix, label, delay = 0,
}: {
  target: number; suffix: string; label: string; delay?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { once: true, margin: "-50px" });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    setCount(0);
    const startTimer = setTimeout(() => {
      const DURATION_MS = 1800;
      const STEPS = 60;
      const increment = target / STEPS;
      let current = 0;
      const countTimer = setInterval(() => {
        current = Math.min(current + increment, target);
        setCount(Math.floor(current));
        if (current >= target) clearInterval(countTimer);
      }, DURATION_MS / STEPS);
    }, delay);
    return () => clearTimeout(startTimer);
  }, [isInView, target, delay]);

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: delay / 1000 }}
      className="stat-item"
    >
      <div className="stat-value">
        {count.toLocaleString()}{suffix}
      </div>
      <div className="stat-label">{label}</div>
    </motion.div>
  );
}

/* ─── MAIN EXPORT ────────────────────────────────────────────────────────── */

export function StatStripSection() {
  const { stats } = useHomeContent();

  return (
    <section className="stat-strip-section">
      <motion.div
        className="stat-strip-gradient-sweep"
        animate={{ backgroundPosition: ["0% 0%", "100% 0%", "0% 0%"] }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
      />
      <div className="page-container py-12">
        <div className="stat-strip-grid">
          {stats.map((stat, i) => (
            <CountUpStat key={i} {...stat} delay={i * 100} />
          ))}
        </div>
      </div>
    </section>
  );
}
