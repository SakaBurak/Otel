"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HistoryPoint } from "@/lib/history";
import { formatPrice } from "@/lib/format";

export interface PriceHistoryChartProps {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
}

interface ChartRow {
  t: number;
  label: string;
  price: number;
  source: string;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PriceHistoryChart({
  hotelId,
  checkInDate,
  checkOutDate,
  adults,
  currency,
}: PriceHistoryChartProps) {
  const [points, setPoints] = useState<HistoryPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      hotelId,
      checkInDate,
      checkOutDate,
      adults: String(adults),
      currency,
    });
    fetch(`/api/price-history?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error ?? "Veri alınamadı.");
        setPoints((json.points ?? []) as HistoryPoint[]);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => controller.abort();
  }, [hotelId, checkInDate, checkOutDate, adults, currency]);

  const rows = useMemo<ChartRow[]>(
    () =>
      (points ?? []).map((p) => ({
        t: Date.parse(p.capturedAt),
        label: formatDateTime(p.capturedAt),
        price: p.price,
        source: p.source,
      })),
    [points],
  );

  if (error) {
    return <div className="p-6 text-center text-sm text-red-600 dark:text-red-400">{error}</div>;
  }

  if (points === null) {
    return (
      <div className="p-6 text-center text-sm text-slate-400">Fiyat geçmişi yükleniyor...</div>
    );
  }

  if (rows.length < 2) {
    return (
      <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Henüz yeterli fiyat geçmişi yok.
        <br />
        Bu otel için aynı tarihlerde birkaç kez arama yapıldıkça grafik oluşacak.
        {rows.length === 1 && (
          <div className="mt-3 text-slate-700 dark:text-slate-200">
            Son kayıt: <span className="font-semibold">{formatPrice(rows[0].price, currency)}</span>{" "}
            ({rows[0].label})
          </div>
        )}
      </div>
    );
  }

  const prices = rows.map((r) => r.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const pad = Math.max(1, Math.round((max - min) * 0.15));

  return (
    <div className="p-4">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-slate-500 dark:text-slate-400">
          {rows.length} kayıt &middot; {currency}
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          En düşük: <span className="font-semibold text-emerald-600">{formatPrice(min, currency)}</span>
          {"  "}| En yüksek: <span className="font-semibold">{formatPrice(max, currency)}</span>
        </span>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
            <YAxis
              domain={[min - pad, max + pad]}
              tick={{ fontSize: 11 }}
              width={70}
              tickFormatter={(v: number) => formatPrice(v, currency)}
            />
            <Tooltip
              formatter={(value) => [formatPrice(Number(value), currency), "Fiyat"] as [string, string]}
              labelFormatter={(label) => `Tarih: ${label}`}
            />
            <Line
              type="monotone"
              dataKey="price"
              stroke="#0ea5e9"
              strokeWidth={2}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
