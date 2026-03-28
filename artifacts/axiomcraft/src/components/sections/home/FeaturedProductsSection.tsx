/**
 * FeaturedProductsSection — "New Acquisitions" product grid.
 *
 * Heading, subheading and product filter are now driven by useHomeContent()
 * so the admin can edit them from Dashboard → Home Editor tab.
 *
 * Filter options:
 *  newest          — Sort by id desc (most recently added)
 *  discounted      — Products with salePrice, sorted by discount % desc
 *  premium         — Highest base price desc
 *  budget          — Lowest base price asc
 *  featured        — Products with a badge set
 *  complete-builds — Products whose categorySlug contains "build" or "gaming"
 */

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useAxiomData } from "@/hooks/use-axiom-data";
import { useHomeContent } from "@/hooks/use-home-content";
import { ProductCard, ProductCardSkeleton } from "@/components/ProductCard";
import { RecentlyViewedCarousel } from "@/components/RecentlyViewedCarousel";
import type { FeaturedFilter } from "@/hooks/use-home-content";
import type { LocalProduct } from "@/types/product";

function applyFilter(products: LocalProduct[], filter: FeaturedFilter): LocalProduct[] {
  switch (filter) {
    case "newest":
      return [...products].sort((a, b) => b.id - a.id).slice(0, 9);

    case "discounted":
      return [...products]
        .filter(p => p.salePrice != null && p.salePrice < p.basePrice)
        .sort((a, b) => {
          const da = (a.basePrice - a.salePrice!) / a.basePrice;
          const db = (b.basePrice - b.salePrice!) / b.basePrice;
          return db - da;
        })
        .slice(0, 9);

    case "premium":
      return [...products].sort((a, b) => b.basePrice - a.basePrice).slice(0, 9);

    case "budget":
      return [...products].sort((a, b) => a.basePrice - b.basePrice).slice(0, 9);

    case "featured":
      return [...products]
        .filter(p => p.badge && p.badge.trim() !== "")
        .sort((a, b) => b.id - a.id)
        .slice(0, 9);

    case "complete-builds":
      return [...products]
        .filter(p => {
          const slug = (p.categorySlug ?? "").toLowerCase();
          const name = (p.category ?? "").toLowerCase();
          return slug.includes("build") || slug.includes("gaming") || slug.includes("pc")
            || name.includes("build") || name.includes("gaming pc") || name.includes("complete");
        })
        .sort((a, b) => b.id - a.id)
        .slice(0, 9);

    default:
      return [...products].sort((a, b) => b.id - a.id).slice(0, 9);
  }
}

export function FeaturedProductsSection() {
  const { products: allProducts, isLoading } = useAxiomData();
  const { featured } = useHomeContent();

  const displayProducts = useMemo(
    () => applyFilter(allProducts, featured.filter),
    [allProducts, featured.filter],
  );

  return (
    <section className="featured-products-section">
      <div className="page-container">

        {/* ── Section Header ── */}
        <div className="featured-products-header">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="section-heading">{featured.heading}</h2>
            <p className="section-subheading">{featured.subheading}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <Link to="/products" className="featured-products-view-all-link">
              VIEW ALL <ChevronRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>

        {/* ── Product Grid ── */}
        <div className="featured-products-grid">
          {isLoading
            ? Array(6).fill(0).map((_, i) => <ProductCardSkeleton key={i} />)
            : displayProducts.length === 0
              ? (
                <div className="col-span-3 py-16 text-center font-mono text-muted-foreground text-sm">
                  No products match this filter. Add some products in the Dashboard first.
                </div>
              )
              : displayProducts.map((product, index) => (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{
                      duration: 0.5,
                      delay: (index % 3) * 0.1,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <ProductCard product={product} fillContainer />
                  </motion.div>
                ))
          }
        </div>

        {/* ── Recently Viewed Carousel ── */}
        <RecentlyViewedCarousel />

      </div>
    </section>
  );
}
