import { createStableContext } from '@/lib/stableContext';
import React, { useContext, useState, ReactNode, useCallback, useEffect, useRef } from 'react';
import { trackMetaEvent } from '@/lib/metaPixel';
import { applyCartAddition } from '@/lib/cartAddition';
import { supabase } from '@/integrations/supabase/client';
import { useSiteSetting } from '@/hooks/useSiteSettingsAll';

export interface CartItem {
  productId: string;
  productName: string;
  price: number;
  size?: string;
  color?: string;
  colorHex?: string;
  quantity: number;
  imageUrl?: string;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (productId: string, size?: string, color?: string) => void;
  updateQuantity: (productId: string, size: string | undefined, quantity: number, color?: string) => void;
  clearCart: () => void;
  getCartTotal: () => number;
  getItemCount: () => number;
  // Checkout modal state
  isCheckoutOpen: boolean;
  setCheckoutOpen: (open: boolean) => void;
  // Single-quantity mode flag (read by UI)
  singleQuantityMode: boolean;
  // Legacy support
  item: CartItem | null;
  setItem: (item: CartItem | null) => void;
}

const CartContext = createStableContext<CartContextType | undefined>('CartContext', undefined);

const CART_STORAGE_KEY = 'mf_cart_v1';

const isValidCartItem = (item: any): item is CartItem => {
  return (
    typeof item === 'object' &&
    item !== null &&
    typeof item.productId === 'string' &&
    typeof item.productName === 'string' &&
    typeof item.price === 'number' &&
    typeof item.quantity === 'number' &&
    item.quantity > 0
  );
};

const loadCartFromStorage = (): CartItem[] => {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem);
  } catch {
    return [];
  }
};

const saveCartToStorage = (items: CartItem[]): void => {
  try {
    if (items.length === 0) {
      localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {}
};

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [items, commitItems] = useState<CartItem[]>(() => loadCartFromStorage());
  const itemsRef = useRef(items);
  const additions = useRef<Array<{item:CartItem;added:number}>>([]);
  const setItems = useCallback((value:CartItem[]|((items:CartItem[])=>CartItem[])) => {
    const next = typeof value==='function'?value(itemsRef.current):value;
    itemsRef.current=next;commitItems(next);
  },[]);
  useEffect(()=>{
    const events=additions.current.splice(0);
    for(const {item,added} of events)void trackMetaEvent('AddToCart',{
      content_ids:[item.productId],value:item.price*added,currency:'BDT',num_items:added,
    });
  },[items]);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => {
    saveCartToStorage(items);
  }, [items]);

  // Single-quantity flag now derives from the shared site_settings query —
  // no dedicated Supabase call. See ROOT_CAUSE_PERFORMANCE_REPORT.md §7.
  const { data: singleQuantityMode = false } = useSiteSetting<boolean>(
    'single_quantity_mode',
    false,
    (raw) => {
      const v = raw as any;
      return !!(v && typeof v === 'object' && v.enabled === true);
    },
  );

  const addItem = useCallback((newItem:CartItem)=>{
    const result=applyCartAddition(itemsRef.current,newItem,singleQuantityMode);
    if(!result.added)return;
    additions.current.push({item:newItem,added:result.added});
    setItems(result.items);
  },[singleQuantityMode,setItems]);

  const removeItem = useCallback((productId: string, size?: string, color?: string) => {
    setItems(currentItems =>
      currentItems.filter(item => !(
        item.productId === productId &&
        item.size === size &&
        item.color === color
      ))
    );
  }, []);

  const updateQuantity = useCallback((productId: string, size: string | undefined, quantity: number, color?: string) => {
    if (quantity <= 0) {
      removeItem(productId, size, color);
      return;
    }

    const cappedQty = singleQuantityMode ? Math.min(1, quantity) : quantity;

    setItems(currentItems =>
      currentItems.map(item =>
        item.productId === productId && item.size === size && item.color === color
          ? { ...item, quantity: cappedQty }
          : item
      )
    );
  }, [removeItem, singleQuantityMode]);

  const clearCart = useCallback(() => {
    setItems([]);
    try { localStorage.removeItem(CART_STORAGE_KEY); } catch {}
  }, []);

  const getCartTotal = useCallback(() => {
    return items.reduce((total, item) => total + item.price * item.quantity, 0);
  }, [items]);

  const getItemCount = useCallback(() => {
    return items.reduce((count, item) => count + item.quantity, 0);
  }, [items]);

  const item = items.length > 0 ? items[0] : null;

  const setItem = useCallback((newItem: CartItem | null) => {
    if (newItem) {
      setItems([newItem]);
    } else {
      setItems([]);
    }
  }, []);

  return (
    <CartContext.Provider value={{
      items,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      getCartTotal,
      getItemCount,
      isCheckoutOpen,
      setCheckoutOpen,
      singleQuantityMode,
      item,
      setItem
    }}>
      {children}
    </CartContext.Provider>
  );
};

const EMPTY_CART: CartContextType = {
  items: [],
  addItem: () => {},
  removeItem: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  getCartTotal: () => 0,
  getItemCount: () => 0,
  isCheckoutOpen: false,
  setCheckoutOpen: () => {},
  singleQuantityMode: false,
  item: null,
  setItem: () => {},
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    console.warn('useCart called outside CartProvider (likely HMR), returning defaults');
    return EMPTY_CART;
  }
  return context;
};
