"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import type { EnrichedWishlist, WishlistPopulatedItem } from "@/lib/wishlist";

export interface ToggleWishlistInput {
  productId: string;
  preferredVariantId?: string;
  preferredColor?: string;
  action?: "toggle" | "add" | "remove";
}

interface WishlistContextType {
  wishlist: EnrichedWishlist | null;
  items: WishlistPopulatedItem[];
  productIds: string[];
  itemCount: number;
  isLoading: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (input: ToggleWishlistInput) => Promise<boolean>;
  removeFromWishlist: (productId: string) => Promise<void>;
  clearWishlist: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<EnrichedWishlist | null>(null);
  const [optimisticProductIds, setOptimisticProductIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const inFlightCountRef = useRef(0);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.wishlist && inFlightCountRef.current === 0) {
          setWishlist(data.wishlist);
          setOptimisticProductIds(data.wishlist.productIds || []);
        }
      }
    } catch (err) {
      console.warn("Failed to fetch wishlist:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWishlist();
  }, [refreshWishlist]);

  const productIdSet = useMemo(
    () => new Set(optimisticProductIds),
    [optimisticProductIds],
  );

  const isWishlisted = useCallback(
    (productId: string) => productIdSet.has(productId),
    [productIdSet],
  );

  const toggleWishlist = useCallback(
    async (input: ToggleWishlistInput): Promise<boolean> => {
      const { productId, preferredVariantId, preferredColor, action = "toggle" } = input;
      if (!productId) return false;

      const currentlySaved = productIdSet.has(productId);
      const nextSaved =
        action === "add" ? true : action === "remove" ? false : !currentlySaved;

      setOptimisticProductIds((prev) => {
        const next = new Set(prev);
        if (nextSaved) next.add(productId);
        else next.delete(productId);
        return Array.from(next);
      });

      inFlightCountRef.current += 1;
      try {
        const res = await fetch("/api/wishlist/toggle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId,
            preferredVariantId,
            preferredColor,
            action,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.wishlist) {
          throw new Error(data?.error || "Failed to update wishlist");
        }
        setWishlist(data.wishlist);
        if (inFlightCountRef.current <= 1) {
          setOptimisticProductIds(data.wishlist.productIds || []);
        }
        return Boolean(data.added);
      } catch (err) {
        console.warn("Wishlist toggle failed:", err);
        // Roll back on failure if no other mutations are pending
        if (inFlightCountRef.current <= 1) {
          setOptimisticProductIds(wishlist?.productIds || []);
        }
        return currentlySaved;
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      }
    },
    [productIdSet, wishlist?.productIds],
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      if (!productId) return;
      setOptimisticProductIds((prev) => prev.filter((id) => id !== productId));
      inFlightCountRef.current += 1;
      try {
        const res = await fetch("/api/wishlist/items", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        const data = await res.json();
        if (res.ok && data?.wishlist) {
          setWishlist(data.wishlist);
          if (inFlightCountRef.current <= 1) {
            setOptimisticProductIds(data.wishlist.productIds || []);
          }
        }
      } catch (err) {
        console.warn("Error removing wishlist item:", err);
        if (inFlightCountRef.current <= 1) {
          setOptimisticProductIds(wishlist?.productIds || []);
        }
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      }
    },
    [wishlist?.productIds],
  );

  const clearWishlist = useCallback(async () => {
    setOptimisticProductIds([]);
    inFlightCountRef.current += 1;
    try {
      const res = await fetch("/api/wishlist/items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearAll: true }),
      });
      const data = await res.json();
      if (res.ok && data?.wishlist) {
        setWishlist(data.wishlist);
        setOptimisticProductIds(data.wishlist.productIds || []);
      }
    } catch (err) {
      console.warn("Error clearing wishlist:", err);
      setOptimisticProductIds(wishlist?.productIds || []);
    } finally {
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
    }
  }, [wishlist?.productIds]);

  const itemCount = optimisticProductIds.length;
  const items = wishlist?.items || [];

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        items,
        productIds: optimisticProductIds,
        itemCount,
        isLoading,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        clearWishlist,
        refreshWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (context === undefined) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}

