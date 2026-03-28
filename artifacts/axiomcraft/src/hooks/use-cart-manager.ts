import { useCallback, useEffect, useState } from "react";
import { useAxiomData } from "./use-axiom-data";

const CART_KEY = "axiom_cart";

export interface OfflineCartItem {
  id: number;
  productId: number;
  quantity: number;
  variantId?: number;
  addedAt: string;
}

interface OfflineCart {
  items: OfflineCartItem[];
  nextItemId: number;
}

function loadCart(): OfflineCart {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (raw) return JSON.parse(raw) as OfflineCart;
  } catch {}
  return { items: [], nextItemId: 1 };
}

function saveCart(cart: OfflineCart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

export function useCartManager() {
  const [cart, setCart] = useState<OfflineCart>(loadCart);
  const { products, isLoading: productsLoading } = useAxiomData();

  useEffect(() => {
    const sync = () => setCart(loadCart());
    window.addEventListener("storage", sync);            // cross-tab
    window.addEventListener("axiom-cart-updated", sync); // same-tab, instant
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("axiom-cart-updated", sync);
    };
  }, []);

  const persist = useCallback((updated: OfflineCart) => {
    saveCart(updated);
    setCart({ ...updated });
    window.dispatchEvent(new Event("axiom-cart-updated")); // notify all hook instances
  }, []);

  const addToCart = useCallback(
    async (productId: number, quantity: number, variantId?: number) => {
      const current = loadCart();
      const existing = current.items.find(
        (i) => i.productId === productId && i.variantId === variantId
      );
      if (existing) {
        const items = current.items.map((i) =>
          i.id === existing.id ? { ...i, quantity: i.quantity + quantity } : i
        );
        persist({ ...current, items });
      } else {
        const newItem: OfflineCartItem = {
          id: current.nextItemId,
          productId,
          quantity,
          variantId,
          addedAt: new Date().toISOString(),
        };
        persist({
          ...current,
          items: [...current.items, newItem],
          nextItemId: current.nextItemId + 1,
        });
      }
    },
    [persist]
  );

  const updateQuantity = useCallback(
    async (itemId: number, quantity: number) => {
      const current = loadCart();
      if (quantity <= 0) {
        persist({ ...current, items: current.items.filter((i) => i.id !== itemId) });
      } else {
        const items = current.items.map((i) =>
          i.id === itemId ? { ...i, quantity } : i
        );
        persist({ ...current, items });
      }
    },
    [persist]
  );

  const removeItem = useCallback(
    async (itemId: number) => {
      const current = loadCart();
      persist({ ...current, items: current.items.filter((i) => i.id !== itemId) });
    },
    [persist]
  );

  const clearCart = useCallback(async () => {
    persist({ items: [], nextItemId: loadCart().nextItemId });
  }, [persist]);

  const itemCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);

  const subtotal = cart.items.reduce((sum, i) => {
    const product = products.find((p) => p.id === i.productId);
    if (!product) return sum;
    return sum + (product.salePrice ?? product.basePrice) * i.quantity;
  }, 0);

  const cartData = {
    items: cart.items.map((i) => {
      const product = products.find((p) => p.id === i.productId);
      const unitPrice = product ? (product.salePrice ?? product.basePrice) : 0;
      return {
        ...i,
        product: product ?? null,
        unitPrice,
        totalPrice: unitPrice * i.quantity,
        lineTotal: unitPrice * i.quantity,
        variantName: undefined as string | undefined,
      };
    }),
    itemCount,
    subtotal,
  };

  return {
    cart: cartData,
    isLoading: productsLoading,
    isAdding: false,
    isUpdating: false,
    addToCart,
    updateQuantity,
    removeItem,
    clearCart,
    itemCount,
    subtotal,
  };
}
