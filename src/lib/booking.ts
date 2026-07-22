import "server-only";
import type { CityResult, PriceQuote, RawHotel } from "./types";

/**
 * RapidAPI - Booking.com (booking-com15 / DataCrawler) istemcisi.
 * Iki adimli akis:
 *   1) searchDestination(query)  -> dest_id + search_type
 *   2) searchHotels(dest_id, ...) -> otel + fiyat listesi
 * Yalnizca sunucu tarafinda calisir (anahtar gizli kalir).
 */

const HOST = process.env.RAPIDAPI_BOOKING_HOST || "booking-com15.p.rapidapi.com";
const BASE = `https://${HOST}`;

export class BookingError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "BookingError";
    this.status = status;
  }
}

export function bookingConfigured(): boolean {
  return Boolean(process.env.RAPIDAPI_KEY);
}

function authHeaders(): Record<string, string> {
  const key = process.env.RAPIDAPI_KEY;
  if (!key) throw new BookingError("RAPIDAPI_KEY tanımlı değil.", 500);
  return { "x-rapidapi-key": key, "x-rapidapi-host": HOST };
}

// --- Ham yanit tipleri (kismi) ---

interface BookingDestination {
  dest_id: string;
  search_type?: string;
  dest_type?: string;
  name?: string;
  city_name?: string;
  label?: string;
  region?: string;
  country?: string;
  cc1?: string;
  latitude?: number;
  longitude?: number;
}

interface BookingPriceValue {
  value?: number;
  currency?: string;
}

interface BookingProperty {
  name?: string;
  latitude?: number;
  longitude?: number;
  reviewScore?: number;
  reviewCount?: number;
  propertyClass?: number;
  accuratePropertyClass?: number;
  photoUrls?: string[];
  currency?: string;
  countryCode?: string;
  priceBreakdown?: {
    grossPrice?: BookingPriceValue;
    strikethroughPrice?: BookingPriceValue;
  };
}

interface BookingHotel {
  hotel_id?: number;
  property?: BookingProperty;
}

// --- Destinasyon arama ---

export async function searchDestination(query: string): Promise<CityResult[]> {
  const url = new URL(`${BASE}/api/v1/hotels/searchDestination`);
  url.searchParams.set("query", query);

  const res = await fetch(url, { headers: authHeaders(), cache: "no-store" });
  const json = (await res.json().catch(() => null)) as
    | { status?: boolean; message?: string; data?: BookingDestination[] }
    | null;

  if (!res.ok || json?.status === false) {
    throw new BookingError(
      json?.message || `Booking destinasyon istegi basarisiz (HTTP ${res.status}).`,
      res.status,
    );
  }

  return (json?.data ?? [])
    .filter((d) => Boolean(d.dest_id))
    .map(toCityResult);
}

function toCityResult(d: BookingDestination): CityResult {
  return {
    // Otel/bolge icin tam ad; boylece Google Hotels sorgusu ve baslik dogru olur.
    name: d.name || d.city_name || d.label || "",
    cityCode: String(d.dest_id),
    countryCode: (d.cc1 || "").toUpperCase(),
    searchType: (d.search_type || d.dest_type || "city").toUpperCase(),
    cityName: d.city_name,
    label: d.label,
  };
}

/**
 * Bir arama metnini tek bir destinasyona cozer. Sehir veya otel (hangisi
 * Booking siralamasinda once geliyorsa) tercih edilir; aksi halde ilk sonuc.
 */
export async function resolveDestination(query: string): Promise<CityResult | null> {
  const results = await searchDestination(query);
  if (results.length === 0) return null;
  return (
    results.find((r) => r.searchType === "CITY" || r.searchType === "HOTEL") ?? results[0]
  );
}

// --- Otel arama ---

interface BookingSearchArgs {
  destId: string;
  searchType?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
}

export async function searchBookingHotels(args: BookingSearchArgs): Promise<RawHotel[]> {
  const url = new URL(`${BASE}/api/v1/hotels/searchHotels`);
  url.searchParams.set("dest_id", args.destId);
  url.searchParams.set("search_type", (args.searchType || "CITY").toUpperCase());
  url.searchParams.set("arrival_date", args.checkInDate);
  url.searchParams.set("departure_date", args.checkOutDate);
  url.searchParams.set("adults", String(args.adults));
  url.searchParams.set("room_qty", "1");
  url.searchParams.set("page_number", "1");
  url.searchParams.set("currency_code", args.currency);
  url.searchParams.set("languagecode", "en-us");
  url.searchParams.set("units", "metric");

  const res = await fetch(url, { headers: authHeaders(), cache: "no-store" });
  const json = (await res.json().catch(() => null)) as
    | { status?: boolean; message?: string; data?: { hotels?: BookingHotel[] } }
    | null;

  if (!res.ok || json?.status === false) {
    throw new BookingError(
      json?.message || `Booking otel istegi basarisiz (HTTP ${res.status}).`,
      res.status,
    );
  }

  const nights = diffInNights(args.checkInDate, args.checkOutDate);
  return (json?.data?.hotels ?? [])
    .map((h) => normalizeBookingHotel(h, args, nights))
    .filter((h): h is RawHotel => h !== null);
}

function normalizeBookingHotel(
  hotel: BookingHotel,
  args: BookingSearchArgs,
  nights: number,
): RawHotel | null {
  const p = hotel.property;
  if (!p?.name) return null;

  const gross = p.priceBreakdown?.grossPrice;
  const value = gross?.value;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;

  const total = Math.round(value * 100) / 100;
  const currency = gross?.currency || p.currency || args.currency;
  const perNight = nights > 0 ? Math.round((total / nights) * 100) / 100 : undefined;

  // Booking puani 0-10; diger kaynaklarla (0-5) tutarli olmasi icin ikiye boluyoruz.
  const rating =
    typeof p.reviewScore === "number" ? Math.round((p.reviewScore / 2) * 10) / 10 : undefined;
  const stars = p.accuratePropertyClass || p.propertyClass || undefined;

  const quote: PriceQuote = {
    source: "Booking.com",
    provider: "booking",
    total,
    perNight,
    currency,
    link: buildBookingLink(p.name, args),
    comparablePrice: total,
  };

  return {
    name: p.name,
    latitude: p.latitude,
    longitude: p.longitude,
    hotelClass: stars,
    rating,
    reviews: p.reviewCount,
    thumbnail: p.photoUrls?.[0],
    quotes: [quote],
  };
}

/** Booking.com'da ilgili otel + tarihler icin arama baglantisi olusturur. */
function buildBookingLink(name: string, args: BookingSearchArgs): string {
  const params = new URLSearchParams({
    ss: name,
    checkin: args.checkInDate,
    checkout: args.checkOutDate,
    group_adults: String(args.adults),
    no_rooms: "1",
    group_children: "0",
  });
  return `https://www.booking.com/searchresults.html?${params.toString()}`;
}

function diffInNights(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}
