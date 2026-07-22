"use client";

import { useCallback, useEffect, useState } from "react";
import type { CityResult, HotelComparison } from "./types";

const STORAGE_KEY = "otel:favorites";

/** Favoriye eklenen otel + eklendigi aramanin baglami. */
export interface FavoriteItem {
  hotel: HotelComparison;
  /** Anlik fiyati tazelemek icin gereken sehir baglami. */
  city?: CityResult;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
  savedAt: string;
}

function isValid(item: unknown): item is FavoriteItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "hotel" in item &&
    typeof (item as FavoriteItem).hotel?.id === "string"
  );
}

/**
 * Otel favorilerini localStorage'da saklayan hook.
 * Ayri "Favori Otellerim" sayfasinin canli arama olmadan kartlari
 * gosterebilmesi icin otel verisi ve arama baglami da saklanir.
 */
export function useFavorites() {
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.filter(isValid));
      }
    } catch {
      // yok say
    }
    setReady(true);
  }, []);

  const persist = useCallback((next: FavoriteItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // yok say
    }
  }, []);

  const isFavorite = useCallback((id: string) => items.some((i) => i.hotel.id === id), [items]);

  const toggle = useCallback(
    (item: FavoriteItem) => {
      const exists = items.some((i) => i.hotel.id === item.hotel.id);
      persist(exists ? items.filter((i) => i.hotel.id !== item.hotel.id) : [item, ...items]);
    },
    [items, persist],
  );

  const remove = useCallback(
    (id: string) => persist(items.filter((i) => i.hotel.id !== id)),
    [items, persist],
  );

  return { items, isFavorite, toggle, remove, count: items.length, ready };
}
