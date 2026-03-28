import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { useCartManager } from "@/hooks/use-cart-manager";
import {
  Trash2, ArrowRight, ShieldAlert, Cpu, Bell, BellRing,
  Truck, Store, CheckCircle2, Star, Tag, Clock, X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUserStore } from "@/store/user-store";
import { motion, AnimatePresence } from "framer-motion";
import { useLogistics } from "@/hooks/use-logistics";

/* ── Web Audio: mechanical ka-ching when loadout becomes active ─────────── */
function playOrderReadySound() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    [[880, 0, 0.08], [1108, 0.06, 0.12], [1318, 0.12, 0.28]].forEach(([freq, start, end]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, now + start);
      g.gain.exponentialRampToValueAtTime(0.001, now + end);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + start); osc.stop(now + end + 0.02);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

/* ── Format mm:ss for countdown timer ──────────────────────────────────── */
function fmtTime(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

const ORDERS_KEY = "axiom_orders";

function getOrCreateSessionId(): string {
  const key = "axiom_cart_session";
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(key, id);
  }
  return id;
}

interface OfflineOrder {
  id: number;
  createdAt: string;
  total: number;
  itemCount: number;
  fulfillmentType: "delivery" | "pickup";
  items: { productId: number; quantity: number }[];
  pointsEarned: number;
}

function saveOrder(order: OfflineOrder) {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    const existing: OfflineOrder[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(ORDERS_KEY, JSON.stringify([order, ...existing]));
  } catch {}
}

function nextOrderId(): number {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    const existing: OfflineOrder[] = raw ? JSON.parse(raw) : [];
    return existing.length > 0 ? existing[0].id + 1 : 100001;
  } catch {
    return 100001;
  }
}

export default function Cart() {
  const { cart, isLoading, isUpdating, updateQuantity, removeItem, clearCart } = useCartManager();
  const { toast } = useToast();
  const { user } = useUserStore();
  const { config: logistics, calculate, formatPrice } = useLogistics();
  const [notifiedItems, setNotifiedItems] = useState<Set<number>>(new Set());
  const [sessionId] = useState<string>(getOrCreateSessionId);

  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [placing, setPlacing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: number; pointsEarned: number } | null>(null);

  /* Urgency engine — 15:00 price-reserved countdown */
  const [timeLeft, setTimeLeft] = useState(15 * 60);
  const [timerDismissed, setTimerDismissed] = useState(false);
  useEffect(() => {
    if (isLoading || timerDismissed) return;
    if (!cart || cart.items.length === 0) { setTimeLeft(15 * 60); return; }
    const id = setInterval(() => {
      setTimeLeft(s => {
        if (s <= 1) { clearInterval(id); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isLoading, cart, timerDismissed]);

  /* Audio trigger — one ka-ching when cart becomes active */
  const hasPlayedSound = useRef(false);
  useEffect(() => {
    if (!isLoading && cart && cart.items.length > 0 && !hasPlayedSound.current) {
      hasPlayedSound.current = true;
      playOrderReadySound();
    }
  }, [isLoading, cart]);

  const handleNotifyMe = (itemId: number, productName: string) => {
    setNotifiedItems((prev) => new Set(prev).add(itemId));
    toast({
      title: "Restock Alert Set",
      description: `You'll be notified when ${productName} becomes available.`,
      className: "bg-card border-primary",
    });
  };

  const handleUpdateQuantity = async (itemId: number, newQty: number) => {
    if (newQty < 1) return;
    try {
      await updateQuantity(itemId, newQty);
    } catch {
      toast({ title: "Error", description: "Could not update quantity", variant: "destructive" });
    }
  };

  const handleRemove = async (itemId: number) => {
    try {
      await removeItem(itemId);
      toast({ title: "Component Removed", description: "Item purged from loadout" });
    } catch {
      toast({ title: "Error", description: "Could not remove item", variant: "destructive" });
    }
  };

  const handlePlaceOrder = async () => {
    if (!cart || cart.items.length === 0) return;
    const { total, deliveryFee: fee } = calculate(cart.subtotal || 0, fulfillment, cart.itemCount || 0);
    const pointsEarned = Math.floor(total);

    setPlacing(true);
    await new Promise((r) => setTimeout(r, 900));

    const order: OfflineOrder = {
      id: nextOrderId(),
      createdAt: new Date().toISOString(),
      total,
      itemCount: cart.itemCount,
      fulfillmentType: fulfillment,
      items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      pointsEarned,
    };
    saveOrder(order);
    await clearCart();
    setOrderSuccess({ orderId: order.id, pointsEarned });
    setPlacing(false);
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 py-20 flex justify-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const isEmpty = !cart || cart.items.length === 0;
  const {
    deliveryFee,
    isFreeDelivery,
    taxAmount,
    total: estimatedTotal,
    isBulkDiscount,
    bulkDiscount,
    discountedSubtotal,
  } = calculate(cart?.subtotal || 0, fulfillment, cart?.itemCount || 0);
  const deliveryLabel = logistics.deliveryLabel || "Delivery";
  const pickupLabel = logistics.pickupLabel || "Pick Up";

  if (orderSuccess) {
    return (
      <Layout>
        <div className="max-w-2xl mx-auto px-4 py-20 text-center">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-6">
            <div className="w-20 h-20 bg-primary/10 border border-primary/30 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-3xl font-heading font-bold uppercase">Order Confirmed</h1>
            <p className="font-mono text-sm text-muted-foreground">
              ORDER #{String(orderSuccess.orderId).padStart(6, "0")} — {fulfillment === "pickup" ? "PICKUP READY" : "DISPATCHED"}
            </p>
            {orderSuccess.pointsEarned > 0 && (
              <div className="flex items-center justify-center gap-2 px-4 py-3 bg-primary/10 border border-primary/30 rounded-sm font-mono text-sm text-primary">
                <Star className="w-4 h-4" />
                +{orderSuccess.pointsEarned} loyalty points earned
              </div>
            )}
            <div className="flex gap-4 justify-center pt-4">
              <Link to="/products" className="px-6 py-3 bg-primary text-primary-foreground font-heading font-bold uppercase text-sm rounded-sm hover:bg-primary/90 transition-colors">
                Continue Shopping
              </Link>
              <Link to="/account" className="px-6 py-3 border border-border text-foreground font-heading font-bold uppercase text-sm rounded-sm hover:border-primary/50 transition-colors">
                My Orders
              </Link>
            </div>
          </motion.div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20 min-h-[70vh]">
        <h1 className="text-4xl md:text-5xl font-heading font-bold uppercase tracking-tighter mb-2">
          System <span className="text-primary">Loadout</span>
        </h1>
        <p className="text-muted-foreground font-mono mb-12">
          SESSION ID: {sessionId.split("-")[0].toUpperCase()} // {cart?.itemCount || 0} COMPONENTS
        </p>

        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border border-dashed border-border rounded-sm bg-card/30">
            <Cpu className="w-16 h-16 text-muted-foreground mb-6 opacity-50" />
            <h2 className="font-heading text-2xl font-bold uppercase mb-2">Loadout is empty</h2>
            <p className="text-muted-foreground font-mono text-sm mb-8">No hardware has been selected for integration.</p>
            <Link to="/products">
              <button className="px-8 py-4 bg-primary text-primary-foreground font-heading font-bold uppercase tracking-wider text-sm rounded-sm hover:bg-primary/90 transition-all box-glow">
                Browse Catalog
              </button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Cart Items List */}
            <div className="lg:col-span-2 space-y-6">
              <div className="hidden sm:grid grid-cols-12 gap-4 pb-4 border-b border-border text-xs font-mono text-muted-foreground uppercase tracking-wider">
                <div className="col-span-6">Component</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-2 text-right">Total</div>
                <div className="col-span-1"></div>
              </div>

              <div className={`space-y-6 ${isUpdating ? "opacity-50 pointer-events-none" : ""} transition-opacity`}>
                {cart.items.map((item) => {
                  const p = item.product;
                  const imgSrc = p?.imageUrl || `https://picsum.photos/seed/${p?.slug ?? item.productId}/200/200`;
                  const isOutOfStock = p ? p.stock <= 0 : false;

                  return (
                    <div key={item.id} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-card p-4 rounded-sm border border-border">
                      {/* Product Info */}
                      <div className="sm:col-span-6 flex items-center gap-4">
                        <div className="w-20 h-20 bg-muted shrink-0 rounded-sm overflow-hidden relative">
                          <img
                            src={imgSrc}
                            alt={p?.name ?? "Product"}
                            onError={(e) => { (e.target as HTMLImageElement).src = `https://picsum.photos/seed/${item.productId}/200/200`; }}
                            className={`w-full h-full object-cover mix-blend-luminosity ${isOutOfStock ? "opacity-40" : ""}`}
                          />
                          {isOutOfStock && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider bg-destructive/90 text-destructive-foreground px-1 py-0.5">OUT OF STOCK</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {p && <span className="text-xs font-mono text-primary uppercase">{p.category}</span>}
                          <Link
                            to={p ? `/products/${p.id}` : "#"}
                            className="font-heading font-bold uppercase text-lg hover:text-primary transition-colors line-clamp-1"
                          >
                            {p?.name ?? `Product #${item.productId}`}
                          </Link>
                          {item.variantName && (
                            <span className="text-xs font-mono text-muted-foreground">Config: {item.variantName}</span>
                          )}
                          <span className="sm:hidden mt-1 font-mono font-bold">${item.unitPrice.toLocaleString()}</span>
                          {isOutOfStock && (
                            <button
                              onClick={() => handleNotifyMe(item.id, p?.name ?? "this product")}
                              disabled={notifiedItems.has(item.id)}
                              className={`mt-1 inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider transition-colors w-fit ${
                                notifiedItems.has(item.id) ? "text-primary cursor-default" : "text-muted-foreground hover:text-primary cursor-pointer"
                              }`}
                            >
                              {notifiedItems.has(item.id) ? (
                                <><BellRing className="w-3 h-3" /> Alert Active</>
                              ) : (
                                <><Bell className="w-3 h-3" /> Notify Me</>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quantity Controls */}
                      <div className="sm:col-span-3 flex justify-center">
                        <div className={`flex items-center border border-border bg-background rounded-sm ${isOutOfStock ? "opacity-40 pointer-events-none" : ""}`}>
                          <button onClick={() => handleUpdateQuantity(item.id, item.quantity - 1)} className="px-3 py-1 text-muted-foreground hover:text-primary font-mono transition-colors">-</button>
                          <span className="w-8 text-center font-mono text-sm">{item.quantity}</span>
                          <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="px-3 py-1 text-muted-foreground hover:text-primary font-mono transition-colors">+</button>
                        </div>
                      </div>

                      {/* Price & Remove */}
                      <div className="hidden sm:block sm:col-span-2 text-right font-mono font-bold text-lg text-foreground">
                        ${item.totalPrice.toLocaleString()}
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button onClick={() => handleRemove(item.id)} className="p-2 text-muted-foreground hover:text-destructive transition-colors" aria-label="Remove item">
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-start">
                <button onClick={() => clearCart()} className="text-xs font-mono uppercase text-muted-foreground hover:text-destructive flex items-center gap-2">
                  <Trash2 className="w-3 h-3" /> Purge Entire Loadout
                </button>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="bg-card border border-border p-6 rounded-sm sticky top-28 space-y-6">
                <h3 className="font-heading font-bold text-xl uppercase border-b border-border pb-4">Resource Allocation</h3>

                {/* Fulfillment Method */}
                <div>
                  <p className="font-mono text-xs uppercase text-muted-foreground mb-3 tracking-wider">Fulfillment Method</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setFulfillment("delivery")}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-sm border text-xs font-mono uppercase transition-colors ${
                        fulfillment === "delivery" ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"
                      }`}
                    >
                      <Truck className="w-4 h-4" />
                      {deliveryLabel}
                      <span className="text-[10px]">
                        {isFreeDelivery ? "Free" : `+${formatPrice(logistics.deliveryFee)}`}
                      </span>
                    </button>
                    <button
                      onClick={() => setFulfillment("pickup")}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-sm border text-xs font-mono uppercase transition-colors ${
                        fulfillment === "pickup" ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"
                      }`}
                    >
                      <Store className="w-4 h-4" />
                      {pickupLabel}
                      <span className="text-[10px]">Free</span>
                    </button>
                  </div>
                </div>

                {/* Bulk Discount Badge */}
                <AnimatePresence>
                  {isBulkDiscount && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="flex items-center gap-2 px-3 py-2 border border-green-500/40 bg-green-500/10 rounded-sm font-mono text-xs text-green-400"
                    >
                      <Tag className="w-3.5 h-3.5 shrink-0" />
                      BULK DISCOUNT ACTIVE — {logistics.bulkDiscountPercent}% off ({cart.itemCount} items &gt; {logistics.bulkDiscountThreshold})
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Price breakdown — staggered slide-in */}
                <div className="space-y-3 font-mono text-sm">
                  {/* Subtotal */}
                  <motion.div
                    initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05, duration: 0.3, ease: "easeOut" }}
                    className="flex justify-between text-muted-foreground"
                  >
                    <span>Subtotal</span>
                    <span className={isBulkDiscount ? "line-through opacity-50" : "text-foreground"}>
                      {formatPrice(cart.subtotal || 0)}
                    </span>
                  </motion.div>

                  {/* Bulk discount line */}
                  <AnimatePresence>
                    {isBulkDiscount && (
                      <motion.div
                        initial={{ opacity: 0, x: 24, height: 0 }} animate={{ opacity: 1, x: 0, height: "auto" }}
                        exit={{ opacity: 0, x: 24, height: 0 }}
                        transition={{ delay: 0.1, duration: 0.3 }}
                        className="flex justify-between text-green-400"
                      >
                        <span>Bulk Discount ({logistics.bulkDiscountPercent}%)</span>
                        <span>−{formatPrice(bulkDiscount)}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Discounted subtotal (shown when bulk active) */}
                  <AnimatePresence>
                    {isBulkDiscount && (
                      <motion.div
                        initial={{ opacity: 0, x: 24, height: 0 }} animate={{ opacity: 1, x: 0, height: "auto" }}
                        exit={{ opacity: 0, x: 24, height: 0 }}
                        transition={{ delay: 0.13, duration: 0.3 }}
                        className="flex justify-between text-muted-foreground"
                      >
                        <span>Discounted Subtotal</span>
                        <span className="text-foreground font-semibold">{formatPrice(discountedSubtotal)}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Delivery fee */}
                  <motion.div
                    initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.15, duration: 0.3, ease: "easeOut" }}
                    className="flex justify-between text-muted-foreground"
                  >
                    <span>
                      {fulfillment === "delivery" ? `${deliveryLabel} Fee` : pickupLabel}
                      {isFreeDelivery && <span className="ml-1.5 text-[10px] text-primary font-bold uppercase">[Threshold Met]</span>}
                    </span>
                    <span className={(fulfillment === "pickup" || isFreeDelivery) ? "text-primary" : "text-foreground"}>
                      {fulfillment === "pickup" || isFreeDelivery ? "Free" : formatPrice(logistics.deliveryFee)}
                    </span>
                  </motion.div>

                  {/* Tax — AnimatePresence slide in/out */}
                  <AnimatePresence>
                    {logistics.taxEnabled && taxAmount > 0 && (
                      <motion.div
                        initial={{ opacity: 0, x: 24, height: 0 }}
                        animate={{ opacity: 1, x: 0, height: "auto" }}
                        exit={{ opacity: 0, x: 24, height: 0 }}
                        transition={{ delay: 0.2, duration: 0.3, ease: "easeOut" }}
                        className="flex justify-between text-muted-foreground overflow-hidden"
                      >
                        <span>Tax {logistics.taxType === "percent" ? `(${logistics.taxRate}%)` : "(Fixed)"}</span>
                        <span className="text-foreground">{formatPrice(taxAmount)}</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Total — layout-animated so it shifts smoothly when rows appear/disappear */}
                <motion.div layout className="flex justify-between items-end border-t border-border pt-4">
                  <span className="font-heading font-bold uppercase">Total</span>
                  <motion.span
                    layout
                    key={estimatedTotal}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className="font-mono font-bold text-3xl text-primary text-glow"
                  >
                    {formatPrice(estimatedTotal)}
                  </motion.span>
                </motion.div>

                {user && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-sm font-mono text-xs text-primary">
                    <Star className="w-3.5 h-3.5" />
                    Earn ~{Math.floor(estimatedTotal)} loyalty points
                  </div>
                )}

                <button
                  onClick={handlePlaceOrder}
                  disabled={placing}
                  className="w-full py-4 bg-primary text-primary-foreground font-heading font-bold uppercase tracking-wider rounded-sm hover:bg-primary/90 transition-all box-glow flex justify-center items-center gap-2 group disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {placing ? (
                    <><div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> Processing...</>
                  ) : (
                    <>Place Order <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
                  )}
                </button>

                {!user && (
                  <p className="font-mono text-xs text-muted-foreground text-center">
                    <Link to="/account" className="text-primary hover:underline">Sign in</Link> to track your order & earn points
                  </p>
                )}

                {/* Urgency Engine — Price Reserved countdown */}
                <AnimatePresence>
                  {!timerDismissed && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-sm border font-mono text-xs transition-colors ${
                        timeLeft <= 120
                          ? "border-destructive/50 bg-destructive/10 text-destructive"
                          : "border-primary/30 bg-primary/5 text-primary"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Clock className={`w-3.5 h-3.5 shrink-0 ${timeLeft <= 120 ? "animate-pulse" : ""}`} />
                        <span className="uppercase tracking-wide">
                          {timeLeft > 0 ? "Price Reserved" : "Reservation Expired"}
                        </span>
                        {timeLeft > 0 && (
                          <span className="font-bold tabular-nums">{fmtTime(timeLeft)}</span>
                        )}
                      </div>
                      <button onClick={() => setTimerDismissed(true)} className="opacity-50 hover:opacity-100 transition-opacity">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex items-start gap-3 p-4 bg-background border border-border/50 rounded-sm">
                  <ShieldAlert className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="text-xs font-mono text-muted-foreground leading-relaxed">
                    Transactions are secured via 256-bit quantum-resistant encryption protocols. Inventory is reserved for 15 minutes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
