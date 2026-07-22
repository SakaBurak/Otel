"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { HotelComparison, HotelsApiResponse } from "@/lib/types";
import { useFavorites, type FavoriteItem } from "@/lib/useFavorites";
import HotelCard from "@/components/HotelCard";
import EmptyState from "@/components/EmptyState";

const CURRENCIES = ["EUR", "USD", "TRY", "GBP"];

function cmpPrice(h: HotelComparison): number {
  return h.cheapest.convertedPrice ?? h.cheapest.comparablePrice;
}

/**
 * Otelin tum tekliflerini secilen para birimine (istemci tarafi) cevirir.
 * Boylece taze veya kayitli fark etmeksizin kart hep secilen birimi gosterir.
 * Kuru bulunamayan teklif kendi cevrilmis degerinde kalir.
 */
function convertHotel(
  h: HotelComparison,
  rates: Record<string, number>,
  target: string,
): HotelComparison {
  const quotes = h.quotes.map((q) => {
    const rate = q.currency === target ? 1 : rates[q.currency];
    if (rate === undefined) return q;
    return {
      ...q,
      convertedPrice: Math.round(q.comparablePrice * rate * 100) / 100,
      convertedCurrency: target,
    };
  });
  const sorted = [...quotes].sort(
    (a, b) => (a.convertedPrice ?? a.comparablePrice) - (b.convertedPrice ?? b.comparablePrice),
  );
  return { ...h, quotes: sorted, cheapest: sorted[0] ?? h.cheapest };
}

/** Sehir + tarih + kisi baglamina gore gruplama anahtari (para birimi haric). */
function contextKey(item: FavoriteItem): string | null {
  const loc = item.city?.cityCode || item.city?.name;
  if (!loc) return null;
  return `${item.city?.name ?? ""}|${item.city?.cityCode ?? ""}|${item.checkInDate}|${item.checkOutDate}|${item.adults}`;
}

export default function FavoritesPage() {
  const { items, isFavorite, toggle, ready } = useFavorites();
  const [freshById, setFreshById] = useState<Record<string, HotelComparison>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");
  const [currency, setCurrency] = useState("EUR");
  const [rates, setRates] = useState<Record<string, number>>({});
  const defaultedRef = useRef(false);

  // Ilk yuklemede para birimini favorilerin kayitli birimine ayarla.
  useEffect(() => {
    if (ready && !defaultedRef.current && items.length > 0) {
      defaultedRef.current = true;
      if (items[0].currency) setCurrency(items[0].currency);
    }
  }, [ready, items]);

  const signature = useMemo(
    () =>
      JSON.stringify(
        items.map((i) => [
          i.hotel.id,
          i.city?.cityCode,
          i.city?.name,
          i.checkInDate,
          i.checkOutDate,
          i.adults,
        ]),
      ),
    [items],
  );

  useEffect(() => {
    if (!ready) return;
    if (items.length === 0) {
      setStatus("done");
      return;
    }

    // Farkli arama baglamlarini grupla (tekrar cagri yapmamak icin).
    const contexts = new Map<string, FavoriteItem>();
    for (const item of items) {
      const key = contextKey(item);
      if (key && !contexts.has(key)) contexts.set(key, item);
    }
    if (contexts.size === 0) {
      setStatus("done");
      return;
    }

    const controller = new AbortController();
    setStatus("loading");

    Promise.allSettled(
      Array.from(contexts.values()).map((item) => {
        const params = new URLSearchParams({
          checkInDate: item.checkInDate,
          checkOutDate: item.checkOutDate,
          adults: String(item.adults),
          currency,
        });
        if (item.city?.name) params.set("city", item.city.name);
        if (item.city?.cityCode) params.set("destId", item.city.cityCode);
        if (item.city?.searchType) params.set("searchType", item.city.searchType);
        return fetch(`/api/hotels?${params.toString()}`, { signal: controller.signal }).then(
          (res) => res.json() as Promise<HotelsApiResponse>,
        );
      }),
    ).then((results) => {
      if (controller.signal.aborted) return;
      const map: Record<string, HotelComparison> = {};
      for (const r of results) {
        if (r.status !== "fulfilled" || !r.value?.hotels) continue;
        for (const h of r.value.hotels) map[h.id] = h;
      }
      setFreshById(map);
      setStatus("done");
    });

    return () => controller.abort();
  }, [ready, signature, currency, items]);

  // Gosterilecek otellerdeki tum kaynak para birimlerini topla.
  const sourceCurrencies = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const h = freshById[item.hotel.id] ?? item.hotel;
      for (const q of h.quotes) set.add(q.currency);
    }
    return Array.from(set).sort();
  }, [items, freshById]);

  // Secilen para birimine gore kur oranlarini cek.
  useEffect(() => {
    const froms = sourceCurrencies.filter((c) => c !== currency);
    if (froms.length === 0) {
      setRates({});
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({ to: currency, from: froms.join(",") });
    fetch(`/api/fx?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { rates?: Record<string, number | null> }) => {
        if (controller.signal.aborted) return;
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(data.rates ?? {})) {
          if (typeof v === "number") clean[k] = v;
        }
        setRates(clean);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [sourceCurrencies, currency]);

  // Her oteli secilen para birimine cevrilmis haliyle hazirla.
  const viewHotels = useMemo(
    () =>
      items.map((item) =>
        convertHotel(freshById[item.hotel.id] ?? item.hotel, rates, currency),
      ),
    [items, freshById, rates, currency],
  );

  const cheapestId = useMemo(() => {
    let best: { id: string; price: number } | null = null;
    for (const h of viewHotels) {
      const price = cmpPrice(h);
      if (!best || price < best.price) best = { id: h.id, price };
    }
    return best?.id;
  }, [viewHotels]);

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Favori Otellerim
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Anlık fiyatlar sayfaya her girişte tazelenir; grafikte fiyat geçmişini görebilirsin.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {status === "loading" && <span className="text-sm text-slate-400">Güncelleniyor...</span>}
          {items.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              Para birimi
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900 outline-none focus:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>

      {!ready ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-700/50" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          variant="favorites"
          title="Henüz favori otelin yok"
          description="Arama sonuçlarındaki yıldız simgesine tıklayarak otelleri favorilerine ekleyebilirsin."
          action={
            <Link
              href="/"
              className="inline-block rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white shadow transition hover:bg-sky-700"
            >
              Aramaya git
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {items.map((item, i) => {
            const fresh = freshById[item.hotel.id];
            const hotel = viewHotels[i];
            const attempted = contextKey(item) !== null;
            return (
              <div
                key={item.hotel.id}
                className="animate-fade-in-up flex flex-col gap-1"
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <StatusBadge status={status} fresh={Boolean(fresh)} attempted={attempted} savedAt={item.savedAt} />
                <HotelCard
                  hotel={hotel}
                  rank={i + 1}
                  isCheapestOverall={hotel.id === cheapestId}
                  isFavorite={isFavorite(item.hotel.id)}
                  onToggleFavorite={toggle}
                  checkInDate={item.checkInDate}
                  checkOutDate={item.checkOutDate}
                  adults={item.adults}
                  currency={currency}
                  city={item.city}
                  historyInline
                />
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function StatusBadge({
  status,
  fresh,
  attempted,
  savedAt,
}: {
  status: "idle" | "loading" | "done";
  fresh: boolean;
  attempted: boolean;
  savedAt: string;
}) {
  if (status === "loading") {
    return <span className="px-1 text-xs text-slate-400">Anlık fiyat güncelleniyor...</span>;
  }
  if (fresh) {
    return (
      <span className="px-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        Güncel fiyat
      </span>
    );
  }
  const saved = new Date(savedAt).toLocaleDateString("tr-TR");
  return (
    <span className="px-1 text-xs text-amber-600 dark:text-amber-400">
      {attempted ? `Anlık fiyat alınamadı - kayıtlı fiyat (${saved})` : `Kayıtlı fiyat (${saved})`}
    </span>
  );
}
