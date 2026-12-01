import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WatchCategory, WatchItem } from "@/lib/aartha/types";

interface WatchState {
  items: WatchItem[];
  add: (symbol: string, category?: WatchCategory) => void;
  remove: (symbol: string, category?: WatchCategory) => void;
  has: (symbol: string) => boolean;
  inCategory: (category: WatchCategory) => WatchItem[];
  setAlert: (symbol: string, price: number | undefined) => void;
}

export const useWatchlist = create<WatchState>()(
  persist(
    (set, get) => ({
      items: [
        { symbol: "RELIANCE", category: "my", addedAt: Date.now() },
        { symbol: "TCS", category: "my", addedAt: Date.now() },
        { symbol: "SBIN", category: "my", addedAt: Date.now() },
        { symbol: "YESBANK", category: "low", addedAt: Date.now() },
        { symbol: "BEL", category: "momentum", addedAt: Date.now() },
      ],
      add: (symbol, category = "my") =>
        set((s) => {
          if (s.items.some((i) => i.symbol === symbol && i.category === category)) return s;
          return { items: [...s.items, { symbol, category, addedAt: Date.now() }] };
        }),
      remove: (symbol, category) =>
        set((s) => ({
          items: s.items.filter((i) =>
            category ? !(i.symbol === symbol && i.category === category) : i.symbol !== symbol,
          ),
        })),
      has: (symbol) => get().items.some((i) => i.symbol === symbol),
      inCategory: (category) => get().items.filter((i) => i.category === category),
      setAlert: (symbol, price) =>
        set((s) => ({
          items: s.items.map((i) => (i.symbol === symbol ? { ...i, alert: price } : i)),
        })),
    }),
    { name: "aartha-watchlist" },
  ),
);
