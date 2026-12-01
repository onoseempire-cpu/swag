import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { useStoreData } from './StoreDataContext';

const CartContext = createContext(null);
const CART_KEY = 'st_cart_items_v1';

export function CartProvider({ children }) {
  const { products, settings } = useStoreData();
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const showFeedback = (text, tone = 'default') => {
    setToast({ id: Date.now(), text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Keep cart prices/stock aligned with live server catalog
  const hydratedItems = useMemo(() => {
    return items.map((item) => {
      const live = products.find((p) => p.id === item.productId);
      if (!live) return item;
      return {
        ...item,
        name: live.name,
        slug: live.slug,
        price: live.effective_price,
        originalPrice: live.price,
        hasDiscount: live.has_discount,
        discountPercent: live.discount_percent,
        image: live.images?.[0] || item.image,
        maxStock: live.stock,
        soldOut: live.sold_out,
      };
    });
  }, [items, products]);

  const addItem = (product, { size, color, quantity = 1 } = {}) => {
    if (!product || product.sold_out || product.stock <= 0) {
      showFeedback('This piece is currently sold out.', 'error');
      return false;
    }
    const chosenSize = size || product.sizes?.[0] || 'Standard';
    const chosenColor = color || product.colors?.[0] || 'Default';
    const qty = Math.max(1, Number(quantity || 1));

    let blockedByStock = false;

    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.size === chosenSize && i.color === chosenColor
      );
      if (idx > -1) {
        const current = prev[idx];
        const nextQty = Math.min(product.stock, current.quantity + qty);
        if (current.quantity >= product.stock) {
          blockedByStock = true;
          return prev;
        }
        const copy = [...prev];
        copy[idx] = { ...current, quantity: nextQty };
        return copy;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          size: chosenSize,
          color: chosenColor,
          quantity: Math.min(product.stock, qty),
          price: product.effective_price,
          originalPrice: product.price,
          hasDiscount: product.has_discount,
          discountPercent: product.discount_percent,
          image: product.images?.[0] || '',
          maxStock: product.stock,
        },
      ];
    });

    if (blockedByStock) {
      showFeedback(`Maximum available stock (${product.stock}) reached.`, 'error');
      return false;
    }

    showFeedback(`Added ${product.name} (${chosenSize}) to bag`);
    setDrawerOpen(true);
    return true;
  };

  const updateQuantity = (productId, size, color, delta) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId === productId && item.size === size && item.color === color) {
            const live = products.find((p) => p.id === productId);
            const cap = live ? live.stock : item.maxStock || 99;
            const next = item.quantity + delta;
            if (next <= 0) return null;
            return { ...item, quantity: Math.min(cap, next) };
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeItem = (productId, size, color) => {
    setItems((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
    );
    showFeedback('Item removed from bag');
  };

  const clearCart = () => setItems([]);

  const subtotal = useMemo(
    () => hydratedItems.reduce((sum, i) => sum + Number(i.price || 0) * i.quantity, 0),
    [hydratedItems]
  );

  const baseDeliveryFee = Math.max(0, Number(settings.delivery_fee || 0));
  const freeThreshold = Math.max(0, Number(settings.free_delivery_threshold || 0));
  const deliveryFee =
    hydratedItems.length === 0
      ? 0
      : freeThreshold > 0 && subtotal >= freeThreshold
      ? 0
      : baseDeliveryFee;

  const total = subtotal + deliveryFee;
  const totalCount = hydratedItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items: hydratedItems,
        totalCount,
        subtotal,
        deliveryFee,
        freeThreshold,
        total,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        toast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
