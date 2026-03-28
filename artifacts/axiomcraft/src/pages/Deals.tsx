import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Layout } from "@/components/layout/Layout";
import { Tag, Zap, ArrowRight, ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useCartManager } from "@/hooks/use-cart-manager";
import { useToast } from "@/hooks/use-toast";
import { useAxiomData } from "@/hooks/use-axiom-data";
import type { LocalProduct } from "@/types/product";

type SortKey = "discount" | "price_asc" | "price_desc" | "savings";

function DealCard({ product, index }: { product: LocalProduct; index: number }) {
  const { addToCart, isAdding } = useCartManager();
  const { toast } = useToast();
  const discount = Math.round(((product.basePrice - product.salePrice!) / product.basePrice) * 100);
  const savings = product.basePrice - product.salePrice!;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      className="group border border-border bg-card rounded-sm overflow-hidden hover:border-primary/50 transition-colors"
    >
      <Link to={`/products/${product.id}`} className="block relative overflow-hidden aspect-[4/3]">
        <img
          src={product.imageUrl || `https://picsum.photos/seed/${product.slug}/600/400`}
          alt={product.name}
          className="w-full h-full object-cover mix-blend-luminosity group-hover:mix-blend-normal transition-all duration-700 group-hover:scale-105"
          onError={(e) => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${product.slug}/600/400`; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-2 flex-wrap">
          <span className="px-2 py-1 bg-destructive text-destructive-foreground font-mono text-xs font-bold uppercase rounded-sm">
            -{discount}%
          </span>
          {product.badge && (
            <span className="px-2 py-1 bg-primary text-primary-foreground font-mono text-xs font-bold uppercase rounded-sm">
              {product.badge}
            </span>
          )}
        </div>
        <div className="absolute bottom-3 right-3">
          <span className="px-2 py-1 bg-background/80 backdrop-blur-sm text-muted-foreground font-mono text-[10px] uppercase rounded-sm">
            Save ${savings.toLocaleString()}
          </span>
        </div>
      </Link>

      <div className="p-5">
        <p className="font-mono text-xs uppercase text-muted-foreground mb-1">{product.category}</p>
        <Link to={`/products/${product.id}`}>
          <h3 className="font-heading font-bold uppercase text-lg leading-tight mb-2 group-hover:text-primary transition-colors line-clamp-2">
            {product.name}
          </h3>
        </Link>
        <p className="font-sans text-sm text-muted-foreground mb-4 line-clamp-2">{product.shortDescription}</p>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-2xl font-mono font-bold text-primary">${product.salePrice!.toLocaleString()}</span>
            <span className="text-sm font-mono text-muted-foreground line-through ml-2">${product.basePrice.toLocaleString()}</span>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={product.stock <= 0 || isAdding}
            onClick={async (e) => {
              e.preventDefault();
              try {
                await addToCart(product.id, 1);
                toast({ title: "Added to Cart", description: `${product.name} → loadout`, className: "bg-card border-primary" });
              } catch {
                toast({ title: "Error", variant: "destructive" });
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground font-mono text-xs uppercase rounded-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Add
          </motion.button>
        </div>

        {product.stock <= 5 && product.stock > 0 && (
          <p className="font-mono text-xs text-orange-400 mt-2 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse inline-block" />
            Only {product.stock} left
          </p>
        )}
        {product.stock <= 0 && (
          <p className="font-mono text-xs text-muted-foreground mt-2">Out of stock</p>
        )}
      </div>
    </motion.div>
  );
}

export default function Deals() {
  const { products, isLoading } = useAxiomData();
  const [sort, setSort] = useState<SortKey>("discount");
  const [categoryFilter, setCategoryFilter] = useState("");

  const deals = useMemo(() => {
    let list = products.filter((p) => p.salePrice != null && p.salePrice < p.basePrice);

    if (categoryFilter) {
      list = list.filter((p) => p.categorySlug === categoryFilter);
    }

    switch (sort) {
      case "discount":
        list = [...list].sort((a, b) => {
          const da = (a.basePrice - a.salePrice!) / a.basePrice;
          const db = (b.basePrice - b.salePrice!) / b.basePrice;
          return db - da;
        });
        break;
      case "savings":
        list = [...list].sort((a, b) => (b.basePrice - b.salePrice!) - (a.basePrice - a.salePrice!));
        break;
      case "price_asc":
        list = [...list].sort((a, b) => a.salePrice! - b.salePrice!);
        break;
      case "price_desc":
        list = [...list].sort((a, b) => b.salePrice! - a.salePrice!);
        break;
    }
    return list;
  }, [products, sort, categoryFilter]);

  const totalSavings = useMemo(
    () => deals.reduce((acc, d) => acc + (d.basePrice - d.salePrice!), 0),
    [deals],
  );

  const categories = useMemo(() => {
    const raw = products
      .filter((p) => p.salePrice != null && p.salePrice < p.basePrice)
      .map((p) => ({ slug: p.categorySlug, label: p.category }));
    const seen = new Map<string, string>();
    raw.forEach(({ slug, label }) => { if (!seen.has(slug)) seen.set(slug, label); });
    return Array.from(seen.entries());
  }, [products]);

  const maxDiscount = useMemo(() => {
    if (deals.length === 0) return 0;
    return Math.max(...deals.map((d) => Math.round(((d.basePrice - d.salePrice!) / d.basePrice) * 100)));
  }, [deals]);

  return (
    <Layout>
      {/* Hero */}
      <section className="relative pt-28 pb-16 border-b border-border overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(240,68,68,0.08),transparent_70%)] pointer-events-none" />
        <motion.div
          className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-destructive/40 to-transparent"
          animate={{ top: ["0%", "100%"] }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="inline-flex items-center gap-2 px-3 py-1 border border-destructive/30 bg-destructive/5 rounded-sm mb-6">
            <Zap className="w-3.5 h-3.5 text-destructive" />
            <span className="text-xs font-mono tracking-widest text-destructive uppercase">
              {isLoading ? "Scanning vault…" : deals.length > 0 ? "Flash Deals Active" : "Deals Vault"}
            </span>
          </motion.div>

          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div>
              {"DEALS VAULT".split(" ").map((w, i) => (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-block mr-4 text-5xl md:text-7xl font-heading font-bold uppercase tracking-tighter text-foreground"
                >
                  {w}
                </motion.span>
              ))}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-muted-foreground font-mono mt-4"
              >
                Premium hardware — reduced. Limited stock. Zero compromise.
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 }}
              className="border border-destructive/30 bg-destructive/5 rounded-sm p-6 text-right shrink-0 min-w-[180px]"
            >
              {isLoading ? (
                <div className="space-y-2">
                  <div className="h-8 w-24 bg-muted/30 rounded animate-pulse ml-auto" />
                  <div className="h-3 w-32 bg-muted/20 rounded animate-pulse ml-auto" />
                  <div className="h-3 w-28 bg-muted/20 rounded animate-pulse ml-auto" />
                </div>
              ) : (
                <>
                  <div className="text-3xl font-mono font-bold text-destructive">${totalSavings.toLocaleString()}</div>
                  <div className="font-mono text-xs uppercase text-muted-foreground">Total savings available</div>
                  <div className="font-mono text-xs text-muted-foreground mt-1">{deals.length} products discounted</div>
                  {maxDiscount > 0 && (
                    <div className="font-mono text-xs text-destructive mt-1">Up to {maxDiscount}% off</div>
                  )}
                </>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Filters + Grid */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Filter bar */}
          {!isLoading && deals.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 mb-8 pb-6 border-b border-border/50">
              <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-background border border-border rounded-sm px-3 py-1.5 font-mono text-xs focus:outline-none focus:border-primary transition-colors uppercase"
              >
                <option value="">All Categories</option>
                {categories.map(([slug, label]) => (
                  <option key={slug} value={slug}>{label}</option>
                ))}
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="bg-background border border-border rounded-sm px-3 py-1.5 font-mono text-xs focus:outline-none focus:border-primary transition-colors uppercase"
              >
                <option value="discount">Sort: Biggest Discount</option>
                <option value="savings">Sort: Biggest Savings</option>
                <option value="price_asc">Sort: Price Low → High</option>
                <option value="price_desc">Sort: Price High → Low</option>
              </select>
              <span className="font-mono text-xs text-muted-foreground ml-auto">
                {deals.length} deal{deals.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Array(8).fill(0).map((_, i) => (
                <div key={i} className="border border-border bg-card rounded-sm overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-muted/30" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 bg-muted/30 rounded w-1/3" />
                    <div className="h-6 bg-muted/30 rounded w-3/4" />
                    <div className="h-4 bg-muted/30 rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : deals.length === 0 ? (
            <div className="text-center py-24">
              <Tag className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-2xl font-heading font-bold uppercase mb-2">No Active Deals</h3>
              <p className="text-muted-foreground font-mono mb-2">
                Set a sale price on any product in the Dashboard to feature it here.
              </p>
              <p className="text-muted-foreground/50 font-mono text-xs mb-8">
                Dashboard → Products → Edit → Sale Price
              </p>
              <div className="flex gap-3 justify-center flex-wrap">
                <Link to="/products">
                  <button className="px-6 py-3 border border-primary text-primary font-mono text-sm uppercase hover:bg-primary hover:text-primary-foreground transition-colors rounded-sm flex items-center gap-2">
                    Browse Full Catalog <ArrowRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {deals.map((deal, i) => (
                <DealCard key={deal.id} product={deal} index={i} />
              ))}
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
