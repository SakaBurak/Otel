"use client";

import { useState } from "react";
import SearchForm, { type SearchValues } from "@/components/SearchForm";
import ComparisonTable from "@/components/ComparisonTable";
import EmptyState from "@/components/EmptyState";
import { useBackgroundTheme } from "@/lib/backgroundTheme";
import type { HotelsApiResponse } from "@/lib/types";

export default function Home() {
  const [data, setData] = useState<HotelsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const { setThemeFromCity } = useBackgroundTheme();

  async function handleSearch(values: SearchValues) {
    setLoading(true);
    setError(null);
    setSearched(true);
    setThemeFromCity(values.city);

    const params = new URLSearchParams({
      city: values.city,
      checkInDate: values.checkInDate,
      checkOutDate: values.checkOutDate,
      adults: String(values.adults),
      currency: values.currency,
    });
    if (values.cityCode) params.set("destId", values.cityCode);
    if (values.searchType) params.set("searchType", values.searchType);

    try {
      const res = await fetch(`/api/hotels?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error ?? "Otel verileri alınamadı.");
      }
      setData(json as HotelsApiResponse);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
          Otel Fiyat Karşılaştırma
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Booking.com ve Google Hotels (Expedia, Vio vb.) fiyatlarını tek yerde karşılaştır.
        </p>
      </header>

      <SearchForm onSearch={handleSearch} loading={loading} />

      <section className="mt-8">
        {loading && <ResultsSkeleton />}

        {!loading && error && (
          <EmptyState
            variant="error"
            title="Bir sorun oluştu"
            description={error}
          />
        )}

        {!loading && !error && data && (
          <div className="animate-fade-in">
            <ComparisonTable data={data} />
          </div>
        )}

        {!loading && !error && !searched && (
          <EmptyState
            variant="search"
            title="Tatiliniz için en iyi fiyatı bulalım"
            description="Bir şehir veya otel adı ile tarih girin; Booking.com ve Google Hotels fiyatlarını sizin için karşılaştıralım."
          />
        )}
      </section>
    </main>
  );
}

function ResultsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-700/50"
        />
      ))}
    </div>
  );
}
