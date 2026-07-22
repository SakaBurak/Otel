"use client";

import { useMemo, useRef, useState } from "react";
import type { HotelComparison, HotelsApiResponse } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { useFavorites } from "@/lib/useFavorites";
import HotelCard from "./HotelCard";
import HotelMapLazy from "./HotelMapLazy";
import EmptyState from "./EmptyState";

type SortOrder = "price-asc" | "price-desc" | "rating-desc" | "stars-desc";
type ViewMode = "list" | "map";

interface ComparisonTableProps {
  data: HotelsApiResponse;
}

function cmpPrice(h: HotelComparison): number {
  return h.cheapest.convertedPrice ?? h.cheapest.comparablePrice;
}

export default function ComparisonTable({ data }: ComparisonTableProps) {
  const [order, setOrder] = useState<SortOrder>("price-asc");
  const [view, setView] = useState<ViewMode>("list");
  const [minStars, setMinStars] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const { isFavorite, toggle, count: favCount } = useFavorites();

  function scrollRowIntoView(id: string) {
    rowRefs.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  const priceBounds = useMemo(() => {
    const prices = data.hotels.map(cmpPrice);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [data.hotels]);

  const filtered = useMemo(() => {
    let list = data.hotels.filter((h) => {
      if (minStars > 0 && (h.hotelClass ?? 0) < minStars) return false;
      if (minRating > 0 && (h.rating ?? 0) < minRating) return false;
      if (maxPrice !== "" && cmpPrice(h) > maxPrice) return false;
      if (onlyFavorites && !isFavorite(h.id)) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (order) {
        case "price-desc":
          return cmpPrice(b) - cmpPrice(a);
        case "rating-desc":
          return (b.rating ?? 0) - (a.rating ?? 0);
        case "stars-desc":
          return (b.hotelClass ?? 0) - (a.hotelClass ?? 0);
        default:
          return cmpPrice(a) - cmpPrice(b);
      }
    });
    return list;
  }, [data.hotels, order, minStars, minRating, maxPrice, onlyFavorites, isFavorite]);

  // Otel adiyla arama yapildiysa aranan oteli, siralamadan bagimsiz olarak en uste sabitle.
  const primaryId = data.primaryId;
  const ordered = useMemo(() => {
    if (!primaryId) return filtered;
    const idx = filtered.findIndex((h) => h.id === primaryId);
    if (idx <= 0) return filtered;
    const copy = [...filtered];
    const [target] = copy.splice(idx, 1);
    copy.unshift(target);
    return copy;
  }, [filtered, primaryId]);

  if (data.hotels.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <Warnings warnings={data.warnings} />
        <EmptyState
          variant="no-results"
          title={`${data.city.name} için teklif bulunamadı`}
          description="Seçili tarihlerde uygun teklif çıkmadı. Büyük şehirleri (Paris, Londra, New York) ve gelecekteki tarihleri deneyin."
        />
      </div>
    );
  }

  const cheapestHotel = data.hotels.reduce((min, h) => (cmpPrice(h) < cmpPrice(min) ? h : min));
  const shownPrices = filtered.map(cmpPrice);
  const avg = shownPrices.length ? shownPrices.reduce((s, p) => s + p, 0) / shownPrices.length : 0;
  const currency = data.currency;

  return (
    <div className="flex flex-col gap-4">
      <Warnings warnings={data.warnings} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Otel (gösterilen)" value={String(filtered.length)} />
        <StatCard
          label="En ucuz"
          value={formatPrice(cmpPrice(cheapestHotel), currency)}
          highlight
        />
        <StatCard label="Ortalama" value={formatPrice(avg, currency)} />
        <StatCard label="Kaynaklar" value={data.providers.join(", ") || "-"} small />
      </div>

      {/* Filtre ve gorunum cubugu */}
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {data.city.name} &middot; {data.nights} gece &middot; {data.adults} kişi
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-700">
            <ToggleButton active={view === "list"} onClick={() => setView("list")}>
              Liste
            </ToggleButton>
            <ToggleButton active={view === "map"} onClick={() => setView("map")}>
              Harita
            </ToggleButton>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <Field label="Sırala">
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as SortOrder)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="price-asc">Fiyat: artan</option>
              <option value="price-desc">Fiyat: azalan</option>
              <option value="rating-desc">Puan: yüksek</option>
              <option value="stars-desc">Yıldız: yüksek</option>
            </select>
          </Field>

          <Field label="Min. yıldız">
            <select
              value={minStars}
              onChange={(e) => setMinStars(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "Hepsi" : `${n}+`}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Min. puan">
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              {[0, 3, 3.5, 4, 4.5].map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "Hepsi" : `${n}+`}
                </option>
              ))}
            </select>
          </Field>

          <Field label={`Maks. fiyat (${currency})`}>
            <input
              type="number"
              min={0}
              value={maxPrice}
              placeholder={String(Math.round(priceBounds.max))}
              onChange={(e) => setMaxPrice(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </Field>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyFavorites}
              onChange={(e) => setOnlyFavorites(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400"
            />
            Sadece favoriler ({favCount})
          </label>
        </div>
      </div>

      {primaryId && ordered.some((h) => h.id === primaryId) && (
        <p className="-mt-1 text-sm text-slate-500 dark:text-slate-400">
          Aradığınız otel en üstte; benzer/yakın oteller altında listelenir.
        </p>
      )}

      {view === "list" ? (
        ordered.length === 0 ? (
          <EmptyState
            variant="filter"
            title="Filtrelere uyan otel yok"
            description="Filtreleri gevşetmeyi veya sıfırlamayı deneyin."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {ordered.map((hotel, i) => (
              <HotelCard
                key={hotel.id}
                hotel={hotel}
                rank={i + 1}
                isCheapestOverall={hotel.id === cheapestHotel.id}
                isPrimary={hotel.id === primaryId}
                isFavorite={isFavorite(hotel.id)}
                onToggleFavorite={toggle}
                checkInDate={data.checkInDate}
                checkOutDate={data.checkOutDate}
                adults={data.adults}
                currency={data.currency}
                city={data.city}
                className="animate-fade-in-up"
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              />
            ))}
          </ul>
        )
      ) : ordered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
          Filtrelere uyan otel yok.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,360px)_1fr]">
          <ul className="hidden max-h-[70vh] flex-col gap-2 overflow-auto pr-1 lg:flex">
            {ordered.map((hotel) => (
              <MapListRow
                key={hotel.id}
                hotel={hotel}
                currency={currency}
                active={activeId === hotel.id}
                cheapest={hotel.id === cheapestHotel.id}
                primary={hotel.id === primaryId}
                onHover={setActiveId}
                onSelect={(id) => {
                  setActiveId(id);
                  setFocusId(id);
                }}
                rowRef={(el) => {
                  rowRefs.current[hotel.id] = el;
                }}
              />
            ))}
          </ul>
          <div className="h-[70vh]">
            <HotelMapLazy
              hotels={ordered}
              cheapestId={cheapestHotel.id}
              activeId={activeId}
              focusId={focusId}
              onMarkerHover={setActiveId}
              onMarkerClick={(id) => {
                setActiveId(id);
                scrollRowIntoView(id);
              }}
            />
          </div>
        </div>
      )}

      <p className="text-center text-xs text-slate-400">
        Fiyatlar {currency} cinsine çevrilerek karşılaştırılır (yaklaşık). Kaynak sitelere tıklayarak
        rezervasyon sayfasına gidebilirsiniz.
      </p>
    </div>
  );
}

function MapListRow({
  hotel,
  currency,
  active,
  cheapest,
  primary,
  onHover,
  onSelect,
  rowRef,
}: {
  hotel: HotelComparison;
  currency: string;
  active: boolean;
  cheapest: boolean;
  primary?: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  rowRef: (el: HTMLLIElement | null) => void;
}) {
  const price = cmpPrice(hotel);
  const displayCurrency = hotel.cheapest.convertedCurrency ?? hotel.cheapest.currency;
  return (
    <li
      ref={rowRef}
      onMouseEnter={() => onHover(hotel.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(hotel.id)}
      className={`cursor-pointer rounded-xl border p-3 transition ${
        active
          ? "border-sky-400 bg-sky-50 ring-1 ring-sky-300 dark:border-sky-500 dark:bg-sky-950/40"
          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {primary && (
              <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                Aradığınız
              </span>
            )}
            <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {hotel.name}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
            {hotel.hotelClass ? <span>{"\u2605".repeat(hotel.hotelClass)}</span> : null}
            {hotel.rating ? <span>{hotel.rating.toFixed(1)}</span> : null}
            <span>{hotel.sourceCount} kaynak</span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div
            className={`text-sm font-bold ${
              cheapest ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {formatPrice(price, displayCurrency || currency)}
          </div>
          <div className="text-[11px] text-slate-400">{hotel.cheapest.source}</div>
        </div>
      </div>
    </li>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:ring-amber-800">
      <ul className="list-inside list-disc space-y-0.5">
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-1 text-sm font-medium transition ${
        active
          ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
          : "text-slate-500 dark:text-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400">
      {label}
      {children}
    </label>
  );
}

function StatCard({
  label,
  value,
  highlight,
  small,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  small?: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-3 ring-1 ${
        highlight
          ? "bg-emerald-50 ring-emerald-200 dark:bg-emerald-900/30 dark:ring-emerald-800"
          : "bg-white ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
      }`}
    >
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div
        className={`mt-0.5 font-bold ${small ? "text-sm" : "text-lg"} ${
          highlight ? "text-emerald-700 dark:text-emerald-300" : "text-slate-900 dark:text-slate-100"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
