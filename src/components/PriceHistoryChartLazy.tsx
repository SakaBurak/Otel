"use client";

import dynamic from "next/dynamic";

// Recharts istemci tarafi bir kutuphanedir; SSR'siz yukleyerek olasi
// hidrasyon/olcum sorunlarindan kaciniyoruz.
const PriceHistoryChartLazy = dynamic(() => import("./PriceHistoryChart"), {
  ssr: false,
  loading: () => (
    <div className="p-6 text-center text-sm text-slate-400">Grafik yükleniyor...</div>
  ),
});

export default PriceHistoryChartLazy;
