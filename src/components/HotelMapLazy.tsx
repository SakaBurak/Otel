"use client";

import dynamic from "next/dynamic";

// Leaflet tarayici API'lerine bagli oldugu icin haritayi yalnizca istemcide yukle.
const HotelMapLazy = dynamic(() => import("./HotelMap"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-700/50" />
  ),
});

export default HotelMapLazy;
