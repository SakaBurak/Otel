"use client";

import { useState, type CSSProperties } from "react";
import type { CityResult, HotelComparison, PriceQuote } from "@/lib/types";
import type { FavoriteItem } from "@/lib/useFavorites";
import { formatPrice } from "@/lib/format";
import Modal from "./Modal";
import HotelMapLazy from "./HotelMapLazy";
import PriceHistoryChartLazy from "./PriceHistoryChartLazy";

interface HotelCardProps {
  hotel: HotelComparison;
  rank: number;
  isCheapestOverall: boolean;
  isPrimary?: boolean;
  isFavorite: boolean;
  onToggleFavorite: (item: FavoriteItem) => void;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
  city?: CityResult;
  /** true ise fiyat gecmisi grafigi kart icinde (modal yerine) gosterilir. */
  historyInline?: boolean;
  className?: string;
  style?: CSSProperties;
}

function priceParts(q: PriceQuote) {
  const currency = q.convertedCurrency ?? q.currency;
  const converted = q.convertedCurrency && q.convertedCurrency !== q.currency;
  const ratio =
    q.convertedPrice !== undefined && q.comparablePrice ? q.convertedPrice / q.comparablePrice : 1;
  const total = q.total !== undefined ? q.total * ratio : (q.convertedPrice ?? q.comparablePrice);
  const perNight = q.perNight !== undefined ? q.perNight * ratio : undefined;
  return { currency, converted, total, perNight };
}

export default function HotelCard({
  hotel,
  rank,
  isCheapestOverall,
  isPrimary,
  isFavorite,
  onToggleFavorite,
  checkInDate,
  checkOutDate,
  adults,
  currency,
  city,
  historyInline,
  className,
  style,
}: HotelCardProps) {
  const [mapOpen, setMapOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const cheapest = hotel.cheapest;
  const cp = priceParts(cheapest);
  const hasCoords = typeof hotel.latitude === "number" && typeof hotel.longitude === "number";

  return (
    <li
      style={style}
      className={`overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition hover:shadow-md dark:bg-slate-800 ${
        isPrimary
          ? "ring-2 ring-sky-500"
          : isCheapestOverall
            ? "ring-2 ring-emerald-500"
            : "ring-slate-200 dark:ring-slate-700"
      } ${className ?? ""}`}
    >
      <div className="flex gap-4 p-4">
        {hotel.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={hotel.thumbnail}
            alt={hotel.name}
            loading="lazy"
            className="hidden h-28 w-36 shrink-0 rounded-xl object-cover sm:block"
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  {rank}
                </span>
                <h3 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                  {hotel.name}
                </h3>
                {isPrimary && (
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                    Aradığınız otel
                  </span>
                )}
                {isCheapestOverall && (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                    En ucuz
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                {hotel.hotelClass ? <span>{"\u2605".repeat(hotel.hotelClass)}</span> : null}
                {hotel.rating ? (
                  <span>
                    {hotel.rating.toFixed(1)}
                    {hotel.reviews ? ` (${hotel.reviews})` : ""}
                  </span>
                ) : null}
                {hotel.address && <span className="truncate">{hotel.address}</span>}
              </div>
            </div>

            <div className="flex shrink-0 items-start gap-2">
              <div className="text-right">
                <div className="text-xs text-slate-400">en düşük</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {cp.converted ? "\u2248 " : ""}
                  {formatPrice(cp.total, cp.currency)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{cheapest.source}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onToggleFavorite({
                    hotel,
                    city,
                    checkInDate,
                    checkOutDate,
                    adults,
                    currency,
                    savedAt: new Date().toISOString(),
                  })
                }
                aria-label={isFavorite ? "Favorilerden çıkar" : "Favorilere ekle"}
                className={`rounded-md p-1 transition ${
                  isFavorite
                    ? "text-amber-500"
                    : "text-slate-300 hover:text-amber-400 dark:text-slate-600"
                }`}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                  <path d="m12 17.27 6.18 3.73-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-900/50">
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {hotel.sourceCount} kaynakta fiyat
              </span>
              <span className="flex items-center gap-3">
                {!historyInline && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    Fiyat geçmişi
                  </button>
                )}
                {hasCoords && (
                  <button
                    type="button"
                    onClick={() => setMapOpen(true)}
                    className="text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
                  >
                    Haritada gör
                  </button>
                )}
              </span>
            </div>
            <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-700/60">
              {hotel.quotes.map((q, i) => {
                const p = priceParts(q);
                const isCheapest = q === cheapest;
                const label = (
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                        q.provider === "booking" ? "bg-sky-500" : "bg-amber-500"
                      }`}
                      title={q.provider === "booking" ? "Booking.com" : "Google Hotels"}
                    />
                    <span className="truncate text-sm text-slate-700 dark:text-slate-200">
                      {q.source}
                    </span>
                  </span>
                );
                return (
                  <li key={`${q.source}-${i}`} className="flex items-center justify-between gap-3 px-1 py-1.5">
                    {q.link ? (
                      <a href={q.link} target="_blank" rel="noopener noreferrer" className="min-w-0 hover:underline">
                        {label}
                      </a>
                    ) : (
                      label
                    )}
                    <span className="shrink-0 text-right">
                      <span
                        className={`text-sm font-semibold ${
                          isCheapest
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {p.converted ? "\u2248 " : ""}
                        {formatPrice(p.total, p.currency)}
                      </span>
                      {p.perNight !== undefined && (
                        <span className="ml-2 text-xs text-slate-400">
                          {formatPrice(p.perNight, p.currency)} / gece
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {historyInline && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50">
              <div className="px-3 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Fiyat geçmişi
              </div>
              <PriceHistoryChartLazy
                hotelId={hotel.id}
                checkInDate={checkInDate}
                checkOutDate={checkOutDate}
                adults={adults}
                currency={currency}
              />
            </div>
          )}
        </div>
      </div>

      <Modal open={mapOpen} onClose={() => setMapOpen(false)} title={hotel.name}>
        <div className="h-[60vh] w-full">
          <HotelMapLazy hotels={[hotel]} cheapestId={hotel.id} single />
        </div>
      </Modal>

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={`Fiyat geçmişi - ${hotel.name}`}>
        {historyOpen && (
          <PriceHistoryChartLazy
            hotelId={hotel.id}
            checkInDate={checkInDate}
            checkOutDate={checkOutDate}
            adults={adults}
            currency={currency}
          />
        )}
      </Modal>
    </li>
  );
}
