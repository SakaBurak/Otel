"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { HotelComparison } from "@/lib/types";
import { formatPrice } from "@/lib/format";

interface HotelMapProps {
  hotels: HotelComparison[];
  cheapestId?: string;
  /** Tek otel modu: kumeleme yok, yakin zoom. */
  single?: boolean;
  /** Liste ile senkron: o an vurgulanan otel. */
  activeId?: string | null;
  /** Listeden secilince haritanin odaklanacagi otel. */
  focusId?: string | null;
  /** Isaretci uzerine gelince/ayrilinca. */
  onMarkerHover?: (id: string | null) => void;
  /** Isaretciye tiklayinca. */
  onMarkerClick?: (id: string) => void;
}

interface Located extends HotelComparison {
  latitude: number;
  longitude: number;
}

function hasCoords(h: HotelComparison): h is Located {
  return typeof h.latitude === "number" && typeof h.longitude === "number";
}

function displayPrice(h: HotelComparison): string {
  const q = h.cheapest;
  return formatPrice(q.convertedPrice ?? q.comparablePrice, q.convertedCurrency ?? q.currency);
}

function priceIcon(text: string, highlight: boolean, active: boolean): L.DivIcon {
  const bg = active ? "#0284c7" : highlight ? "#059669" : "#0f172a";
  const scale = active ? 1.18 : 1;
  const ring = active ? "0 0 0 3px rgba(2,132,199,.35)," : "";
  const html = `<div style="
      background:${bg};color:#fff;padding:2px 8px;border-radius:9999px;
      font-size:12px;font-weight:700;white-space:nowrap;
      box-shadow:${ring}0 1px 4px rgba(0,0,0,.35);border:2px solid #fff;
      transform:translate(-50%,-50%) scale(${scale});
      transition:transform .12s ease, background .12s ease;">${text}</div>`;
  return L.divIcon({ html, className: "hotel-price-marker", iconSize: [0, 0], iconAnchor: [0, 0] });
}

function clusterIcon(cluster: { getChildCount: () => number }): L.DivIcon {
  const count = cluster.getChildCount();
  const html = `<div style="
      background:#0ea5e9;color:#fff;width:40px;height:40px;border-radius:9999px;
      display:flex;align-items:center;justify-content:center;font-weight:700;
      border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.4);">${count}</div>`;
  return L.divIcon({ html, className: "hotel-cluster", iconSize: [40, 40] });
}

function FitBounds({ points, single }: { points: Array<[number, number]>; single?: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (single || points.length === 1) {
      map.setView(points[0], 15);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
  }, [map, points, single]);
  return null;
}

/** Listeden bir otel secilince haritayi o konuma yumusakca kaydirir. */
function FocusOn({ point }: { point: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    map.flyTo(point, Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [map, point]);
  return null;
}

function HotelMarker({
  hotel,
  highlight,
  active,
  onHover,
  onClick,
}: {
  hotel: Located;
  highlight: boolean;
  active: boolean;
  onHover?: (id: string | null) => void;
  onClick?: (id: string) => void;
}) {
  const label = displayPrice(hotel);
  return (
    <Marker
      position={[hotel.latitude, hotel.longitude]}
      icon={priceIcon(label, highlight, active)}
      zIndexOffset={active ? 2000 : highlight ? 1000 : 0}
      eventHandlers={{
        click: () => onClick?.(hotel.id),
        mouseover: () => onHover?.(hotel.id),
        mouseout: () => onHover?.(null),
      }}
    >
      <Popup>
        <div className="min-w-[180px]">
          <div className="text-sm font-semibold text-slate-900">{hotel.name}</div>
          {(hotel.hotelClass || hotel.rating) && (
            <div className="mt-0.5 text-xs text-slate-500">
              {hotel.hotelClass ? "\u2605".repeat(hotel.hotelClass) + " " : ""}
              {hotel.rating ? `${hotel.rating.toFixed(1)} puan` : ""}
            </div>
          )}
          <div className="mt-1 text-sm">
            <span className="font-bold text-emerald-600">{label}</span>
            <span className="text-slate-500"> &middot; {hotel.cheapest.source}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-400">{hotel.sourceCount} kaynakta fiyat</div>
        </div>
      </Popup>
    </Marker>
  );
}

export default function HotelMap({
  hotels,
  cheapestId,
  single,
  activeId,
  focusId,
  onMarkerHover,
  onMarkerClick,
}: HotelMapProps) {
  const located = useMemo(() => hotels.filter(hasCoords), [hotels]);
  const points = useMemo<Array<[number, number]>>(
    () => located.map((h) => [h.latitude, h.longitude]),
    [located],
  );
  const focusPoint = useMemo<[number, number] | null>(() => {
    if (!focusId) return null;
    const h = located.find((x) => x.id === focusId);
    return h ? [h.latitude, h.longitude] : null;
  }, [located, focusId]);

  if (located.length === 0) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl bg-white p-8 text-center text-slate-500 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700">
        Bu sonuç(lar) için konum bilgisi bulunamadı, harita gösterilemiyor.
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-hidden rounded-2xl ring-1 ring-slate-200 dark:ring-slate-700">
      <MapContainer center={points[0]} zoom={single ? 15 : 12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={points} single={single} />
        <FocusOn point={focusPoint} />
        {single ? (
          located.map((h) => (
            <HotelMarker
              key={h.id}
              hotel={h}
              highlight={h.id === cheapestId}
              active={h.id === activeId}
              onHover={onMarkerHover}
              onClick={onMarkerClick}
            />
          ))
        ) : (
          <MarkerClusterGroup chunkedLoading iconCreateFunction={clusterIcon}>
            {located.map((h) => (
              <HotelMarker
                key={h.id}
                hotel={h}
                highlight={h.id === cheapestId}
                active={h.id === activeId}
                onHover={onMarkerHover}
                onClick={onMarkerClick}
              />
            ))}
          </MarkerClusterGroup>
        )}
      </MapContainer>
    </div>
  );
}
