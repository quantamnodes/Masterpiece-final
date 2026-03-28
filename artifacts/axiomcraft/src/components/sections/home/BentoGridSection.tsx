/**
 * BentoGridSection — asymmetric 3-cell category card grid ("Hardware Matrix").
 *
 * All text and background images are now driven by useHomeContent() so the
 * admin can edit them live from Dashboard → Home Editor tab.
 *
 * Background selection uses the SECTION_BG registry (5 static + 5 animated).
 * Photo-style backgrounds get the luminosity-blend treatment; others render
 * at full opacity without blending.
 *
 * Layout:
 *  - Cell 0 spans 2 columns × 2 rows (featured, large)
 *  - Cells 1 & 2 each span 1×1
 */

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Shield, ChevronRight } from "lucide-react";
import { useHomeContent } from "@/hooks/use-home-content";
import { SECTION_BG, type SectionBgId } from "@/components/section-backgrounds";

const GRID_SPANS = [
  "md:col-span-2 md:row-span-2",
  "",
  "",
];

export function BentoGridSection() {
  const { bento } = useHomeContent();

  return (
    <section className="bento-grid-section">
      <div className="page-container">

        {/* ── Section Header ── */}
        <div className="bento-grid-header">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="section-heading">{bento.heading}</h2>
            <p className="section-subheading">{bento.subheading}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <Link to="/products" className="bento-grid-view-all-link">
              VIEW ALL <ChevronRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>

        {/* ── Asymmetric Card Grid ── */}
        <div className="bento-grid">
          {bento.cells.map((cell, index) => {
            const bgEntry = SECTION_BG[cell.imageKey as SectionBgId]
              ?? SECTION_BG["dark-glow"];
            const BgComp = bgEntry.component;
            const isFeatured = index === 0;

            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 40, scale: 0.96 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{
                  duration: 0.6,
                  delay: index * 0.12,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={GRID_SPANS[index]}
              >
                <Link to={cell.link} className="bento-card group">

                  {/* Background — photo or animated/static component */}
                  {bgEntry.isPhoto ? (
                    <motion.div
                      className="bento-card-image"
                      whileHover={{ scale: 1.07 }}
                      transition={{ duration: 0.7 }}
                      style={{ overflow: "hidden" }}
                    >
                      <BgComp />
                    </motion.div>
                  ) : (
                    <div
                      className="absolute inset-0 opacity-75 group-hover:opacity-100 transition-opacity duration-700 overflow-hidden"
                    >
                      <BgComp />
                    </div>
                  )}

                  {/* Gradient overlay — text legibility */}
                  <div className="bento-card-overlay" />

                  {/* Text content */}
                  <motion.div
                    className="bento-card-content"
                    initial={{ y: 10, opacity: 0.8 }}
                    whileHover={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    {!bgEntry.isPhoto && bgEntry.label === "Dark Glow" && (
                      <Shield className="bento-card-icon" />
                    )}
                    <h3 className={isFeatured ? "bento-card-title bento-card-title--large" : "bento-card-title"}>
                      {cell.title}
                    </h3>
                    <p className="bento-card-subtitle">{cell.subtitle}</p>
                  </motion.div>

                  {/* Corner chevron */}
                  <motion.div
                    className="bento-card-corner-indicator"
                    whileHover={{ rotate: 90 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ChevronRight className="bento-card-corner-icon" />
                  </motion.div>

                </Link>
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
