import "server-only";
import type {
  PriceQuote,
  RawHotel,
  SerpApiHotelsResponse,
  SerpApiPrice,
  SerpApiProperty,
} from "./types";

/**
 * SerpApi Google Hotels istemcisi.
 * Google Hotels'in topladigi coklu site (Booking, Expedia, Vio.com vb.)
 * fiyatlarini tek istekle getirir. Yalnizca sunucu tarafinda calisir.
 */

const BASE_URL = "https://serpapi.com/search.json";

export class SerpApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "SerpApiError";
    this.status = status;
  }
}

export function serpapiConfigured(): boolean {
  return Boolean(process.env.SERPAPI_KEY);
}

interface SearchArgs {
  query: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
  /** Google ulke/dil kodlari (sonuclarin bolgesini etkiler). */
  gl?: string;
  hl?: string;
}

/**
 * Google Hotels'te arama yapar ve normalize edilmis otel listesini dondurur.
 * Her otelin `quotes` dizisi, farkli sitelerin fiyatlarini icerir.
 */
export async function searchGoogleHotels(args: SearchArgs): Promise<RawHotel[]> {
  const apiKey = process.env.SERPAPI_KEY;
  if (!apiKey) {
    throw new SerpApiError("SERPAPI_KEY tanimli degil.", 500);
  }

  const url = new URL(BASE_URL);
  url.searchParams.set("engine", "google_hotels");
  url.searchParams.set("q", args.query);
  url.searchParams.set("check_in_date", args.checkInDate);
  url.searchParams.set("check_out_date", args.checkOutDate);
  url.searchParams.set("adults", String(args.adults));
  url.searchParams.set("currency", args.currency);
  url.searchParams.set("gl", args.gl ?? "us");
  url.searchParams.set("hl", args.hl ?? "en");
  url.searchParams.set("api_key", apiKey);

  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json().catch(() => null)) as SerpApiHotelsResponse | null;

  if (!res.ok || json?.error) {
    throw new SerpApiError(json?.error ?? `SerpApi istegi basarisiz (HTTP ${res.status}).`, res.status);
  }

  const properties = json?.properties ?? [];
  const nights = diffInNights(args.checkInDate, args.checkOutDate);

  return properties
    .map((p) => normalizeProperty(p, args.currency, nights))
    .filter((h): h is RawHotel => h !== null);
}

function normalizeProperty(
  property: SerpApiProperty,
  currency: string,
  nights: number,
): RawHotel | null {
  const quotes: PriceQuote[] = [];

  for (const price of property.prices ?? []) {
    const quote = buildQuote(price, currency, nights, property.link);
    if (quote) quotes.push(quote);
  }

  // prices[] bos ise otelin genel fiyatini tek bir teklif olarak kullan.
  if (quotes.length === 0) {
    const total = property.total_rate?.extracted_lowest;
    const perNight = property.rate_per_night?.extracted_lowest;
    const comparable = total ?? (perNight !== undefined ? perNight * Math.max(nights, 1) : undefined);
    if (comparable === undefined) return null;
    quotes.push({
      source: "Google Hotels",
      provider: "google",
      total,
      perNight,
      currency,
      link: property.link,
      comparablePrice: comparable,
    });
  }

  return {
    name: property.name,
    latitude: property.gps_coordinates?.latitude,
    longitude: property.gps_coordinates?.longitude,
    hotelClass: property.extracted_hotel_class,
    rating: property.overall_rating,
    reviews: property.reviews,
    thumbnail: property.images?.[0]?.thumbnail,
    quotes,
  };
}

function buildQuote(
  price: SerpApiPrice,
  currency: string,
  nights: number,
  propertyLink?: string,
): PriceQuote | null {
  const total = price.total_rate?.extracted_lowest;
  const perNight = price.rate_per_night?.extracted_lowest;
  const comparable =
    total ?? (perNight !== undefined ? perNight * Math.max(nights, 1) : undefined);
  if (comparable === undefined) return null;

  return {
    source: price.source,
    provider: "google",
    total,
    perNight,
    currency,
    logo: price.logo,
    link: price.link ?? propertyLink,
    comparablePrice: comparable,
  };
}

function diffInNights(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}
