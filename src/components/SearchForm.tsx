"use client";

import { useEffect, useRef, useState } from "react";
import type { CityResult } from "@/lib/types";
import DateField from "./DateField";

export interface SearchValues {
  city: string;
  /** Secilen onerinin Booking dest_id'si (varsa). */
  cityCode?: string;
  searchType?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
}

const CURRENCIES = ["EUR", "USD", "TRY", "GBP"];

interface SearchFormProps {
  onSearch: (values: SearchValues) => void;
  loading: boolean;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function defaultDates() {
  const inDate = new Date();
  inDate.setDate(inDate.getDate() + 14);
  const outDate = new Date(inDate);
  outDate.setDate(outDate.getDate() + 2);
  return { checkIn: toISODate(inDate), checkOut: toISODate(outDate) };
}

export default function SearchForm({ onSearch, loading }: SearchFormProps) {
  const { checkIn, checkOut } = defaultDates();
  const [city, setCity] = useState("");
  const [checkInDate, setCheckInDate] = useState(checkIn);
  const [checkOutDate, setCheckOutDate] = useState(checkOut);
  const [adults, setAdults] = useState(1);
  const [currency, setCurrency] = useState("EUR");
  const [error, setError] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<CityResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityResult | null>(null);
  const skipNextFetch = useRef(false);

  const today = toISODate(new Date());

  // Sehir adi degistikce (debounce) oneri getir.
  useEffect(() => {
    if (skipNextFetch.current) {
      skipNextFetch.current = false;
      return;
    }
    const keyword = city.trim();
    if (keyword.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/city?keyword=${encodeURIComponent(keyword)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { results?: CityResult[] };
        setSuggestions(json.results ?? []);
        setShowSuggestions(true);
      } catch {
        // iptal/aglar hatasi - yok say
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [city]);

  function selectSuggestion(s: CityResult) {
    skipNextFetch.current = true;
    setCity(s.name);
    setSelectedCity(s);
    setSuggestions([]);
    setShowSuggestions(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!city.trim()) {
      setError("Lütfen bir şehir veya otel adı girin.");
      return;
    }
    if (checkOutDate <= checkInDate) {
      setError("Çıkış tarihi giriş tarihinden sonra olmalı.");
      return;
    }

    setShowSuggestions(false);
    const trimmed = city.trim();
    const picked = selectedCity && selectedCity.name === trimmed ? selectedCity : null;
    onSearch({
      city: trimmed,
      cityCode: picked?.cityCode,
      searchType: picked?.searchType,
      checkInDate,
      checkOutDate,
      adults,
      currency,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-4 rounded-2xl bg-white p-5 shadow-lg ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-6 lg:items-end dark:bg-slate-800 dark:ring-slate-700"
    >
      <div className="relative lg:col-span-2">
        <label htmlFor="city" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
          Şehir veya otel
        </label>
        <input
          id="city"
          type="text"
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            if (selectedCity && e.target.value !== selectedCity.name) setSelectedCity(null);
          }}
          onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          placeholder="örn. Paris, Hilton Istanbul, Antalya"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          autoComplete="off"
        />
        {showSuggestions && suggestions.length > 0 && (
          <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-600 dark:bg-slate-900">
            {suggestions.map((s) => (
              <li key={`${s.cityCode}-${s.name}`}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectSuggestion(s)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="truncate">{s.label ?? s.name}</span>
                  {s.searchType === "HOTEL" ? (
                    <span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                      Otel
                    </span>
                  ) : (
                    s.countryCode && (
                      <span className="shrink-0 text-xs text-slate-400">{s.countryCode}</span>
                    )
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <DateField id="checkIn" label="Giriş tarihi" min={today} value={checkInDate} onChange={setCheckInDate} />

      <DateField id="checkOut" label="Çıkış tarihi" min={checkInDate} value={checkOutDate} onChange={setCheckOutDate} />

      <div>
        <label htmlFor="adults" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
          Yetişkin
        </label>
        <select
          id="adults"
          value={adults}
          onChange={(e) => setAdults(Number(e.target.value))}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="currency" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
          Para birimi
        </label>
        <select
          id="currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="lg:col-span-6">
        {error && <p className="mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-sky-600 px-4 py-2.5 font-semibold text-white shadow transition hover:bg-sky-700 focus:ring-2 focus:ring-sky-300 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading ? "Aranıyor..." : "Otelleri karşılaştır"}
        </button>
      </div>
    </form>
  );
}
