import { NextRequest, NextResponse } from "next/server";
import {
  bookingConfigured,
  BookingError,
  resolveDestination,
  searchBookingHotels,
} from "@/lib/booking";
import { searchGoogleHotels, serpapiConfigured, SerpApiError } from "@/lib/serpapi";
import { mergeHotels, normalizeName } from "@/lib/merge";
import { cached } from "@/lib/cache";
import { getRate } from "@/lib/fx";
import { historyStore, type PriceSnapshot } from "@/lib/history";
import type { CityResult, HotelsApiResponse, RawHotel } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ayni arama icin sonuclari 10 dk onbellekte tut.
const SEARCH_TTL_MS = 10 * 60 * 1000;

/**
 * GET /api/hotels?city=Paris&checkInDate=2026-08-01&checkOutDate=2026-08-03&adults=1&currency=EUR
 * Booking.com (RapidAPI) ve SerpApi (Google Hotels - coklu site) fiyatlarini birlestirir.
 * Istemci `destId` (Booking dest_id) gonderirse cozumleme adimi atlanir.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const cityName = sp.get("city")?.trim();
  // Geriye donuk uyum: dest_id hem `destId` hem `cityCode` ile gelebilir.
  const destId = (sp.get("destId") || sp.get("cityCode"))?.trim();
  const searchType = sp.get("searchType")?.trim() || undefined;
  const checkInDate = sp.get("checkInDate")?.trim();
  const checkOutDate = sp.get("checkOutDate")?.trim();
  const adults = clampInt(sp.get("adults"), 1, 9, 1);
  const currency = (sp.get("currency")?.trim() || process.env.DEFAULT_CURRENCY || "EUR").toUpperCase();

  if (!cityName && !destId) {
    return NextResponse.json({ error: "'city' veya 'destId' parametresi gerekli." }, { status: 400 });
  }
  if (!checkInDate || !checkOutDate) {
    return NextResponse.json(
      { error: "'checkInDate' ve 'checkOutDate' parametreleri gerekli (YYYY-MM-DD)." },
      { status: 400 },
    );
  }

  const nights = diffInNights(checkInDate, checkOutDate);
  if (nights <= 0) {
    return NextResponse.json({ error: "Çıkış tarihi giriş tarihinden sonra olmalı." }, { status: 400 });
  }

  const cacheKey = `hotels:${(cityName ?? "").toLowerCase()}:${destId ?? ""}:${searchType ?? ""}:${checkInDate}:${checkOutDate}:${adults}:${currency}`;
  const body = await cached<HotelsApiResponse>(cacheKey, SEARCH_TTL_MS, () =>
    computeSearch({ cityName, destId, searchType, checkInDate, checkOutDate, adults, currency, nights }),
  );
  return NextResponse.json(body);
}

interface ComputeArgs {
  cityName?: string;
  destId?: string;
  searchType?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
  nights: number;
}

async function computeSearch(args: ComputeArgs): Promise<HotelsApiResponse> {
  const { cityName, checkInDate, checkOutDate, adults, currency, nights } = args;
  const warnings: string[] = [];

  let city: CityResult = {
    name: cityName ?? "",
    cityCode: args.destId ?? "",
    countryCode: "",
    searchType: args.searchType,
  };

  // Destinasyon cozumleme: dest_id yoksa sehir adindan cozumle.
  if (!city.cityCode && cityName && bookingConfigured()) {
    try {
      const resolved = await resolveDestination(cityName);
      if (resolved) city = resolved;
    } catch (err) {
      warnings.push(bookingWarning(err));
    }
  }

  const isHotelSearch = city.searchType === "HOTEL";

  // destId dogrudan verildiginde cozumleme atlanir ve sehir adi bos kalir;
  // otel aramasinda SerpApi'yi sehir uzerinden sorgulayabilmek icin tamamla.
  if (isHotelSearch && !city.cityName && cityName && bookingConfigured()) {
    try {
      const resolved = await resolveDestination(cityName);
      if (resolved?.cityName) city = { ...city, cityName: resolved.cityName };
    } catch {
      // Sehir baglami zorunlu degil; sessizce otel adina geri dus.
    }
  }

  // Otel aramasinda SerpApi'yi sehir uzerinden sorgula: tekil otel sorgusu Google
  // Hotels'te cogu zaman bos doner, sehir sorgusu ise otelin coklu-site fiyatlarini
  // guvenilir getirir ve isim eslesmesiyle Booking sonucuyla birlesir.
  const serpQuery = isHotelSearch
    ? city.cityName || city.name || cityName || ""
    : city.name || cityName || "";

  // Iki kaynagi paralel cek: Booking.com (dogrudan) + Google Hotels (SerpApi).
  const [bookingResult, serpResult] = await Promise.allSettled([
    bookingConfigured() && city.cityCode
      ? searchBookingHotels({
          destId: city.cityCode,
          searchType: city.searchType,
          checkInDate,
          checkOutDate,
          adults,
          currency,
        })
      : Promise.resolve<RawHotel[]>([]),
    serpapiConfigured() && serpQuery
      ? searchGoogleHotels({
          query: serpQuery,
          checkInDate,
          checkOutDate,
          adults,
          currency,
        })
      : Promise.resolve<RawHotel[]>([]),
  ]);

  const providers: string[] = [];
  const sources: RawHotel[][] = [];

  if (bookingResult.status === "fulfilled") {
    if (bookingResult.value.length > 0) providers.push("Booking.com");
    sources.push(bookingResult.value);
  } else {
    warnings.push(bookingWarning(bookingResult.reason));
  }

  if (serpResult.status === "fulfilled") {
    if (serpResult.value.length > 0) providers.push("Google Hotels");
    sources.push(serpResult.value);
  } else {
    warnings.push(serpWarning(serpResult.reason));
  }

  if (!bookingConfigured()) {
    warnings.push("Booking.com (RapidAPI) anahtarı tanımlı değil.");
  }

  // Farkli para birimlerini hedef para birimine cevir (adil karsilastirma icin).
  const fxOk = await applyFx(sources, currency);
  if (!fxOk) {
    warnings.push("Döviz kuru alınamadı; bazı fiyatlar kendi para biriminde gösteriliyor.");
  }

  const hotels = mergeHotels(sources);

  // Otel adiyla arama yapildiysa aranan oteli isaretle (listede en uste sabitlenir).
  let primaryId: string | undefined;
  if (isHotelSearch && city.name) {
    const target = normalizeName(city.name);
    primaryId =
      hotels.find((h) => normalizeName(h.name) === target)?.id ??
      hotels.find((h) => {
        const n = normalizeName(h.name);
        return n.length >= 4 && (n.includes(target) || target.includes(n));
      })?.id;
  }

  // Fiyat gecmisi icin anlik goruntuleri kaydet (bloklamadan).
  if (hotels.length > 0) {
    const capturedAt = new Date().toISOString();
    const snapshots: PriceSnapshot[] = hotels.map((h) => ({
      hotelId: h.id,
      hotelName: h.name,
      checkInDate,
      checkOutDate,
      adults,
      currency,
      price: h.cheapest.convertedPrice ?? h.cheapest.comparablePrice,
      source: h.cheapest.source,
      capturedAt,
    }));
    void historyStore.record(snapshots).catch(() => {});
  }

  return {
    city,
    checkInDate,
    checkOutDate,
    adults,
    nights,
    currency,
    count: hotels.length,
    hotels,
    primaryId,
    providers,
    warnings: dedupe(warnings),
  };
}

/**
 * Tum tekliflerin `comparablePrice` degerini hedef para birimine cevirir.
 * Her para birimi icin tek kur cagrisi yapar. Tumu basariliysa true doner.
 */
async function applyFx(sources: RawHotel[][], target: string): Promise<boolean> {
  const currencies = new Set<string>();
  for (const list of sources) {
    for (const h of list) {
      for (const q of h.quotes) currencies.add(q.currency);
    }
  }

  const rates = new Map<string, number>();
  let allOk = true;
  await Promise.all(
    Array.from(currencies).map(async (cur) => {
      const rate = await getRate(cur, target);
      if (rate === null) allOk = false;
      else rates.set(cur, rate);
    }),
  );

  for (const list of sources) {
    for (const h of list) {
      for (const q of h.quotes) {
        const rate = rates.get(q.currency);
        if (rate !== undefined) {
          q.convertedPrice = Math.round(q.comparablePrice * rate * 100) / 100;
          q.convertedCurrency = target;
        }
      }
    }
  }

  return allOk;
}

// --- Yardimcilar ---

function bookingWarning(err: unknown): string {
  if (err instanceof BookingError) return `Booking.com: ${err.message}`;
  return "Booking.com verisi alınamadı.";
}

function serpWarning(err: unknown): string {
  if (err instanceof SerpApiError) return `SerpApi: ${err.message}`;
  return "SerpApi (Google Hotels) verisi alınamadı.";
}

function dedupe(arr: string[]): string[] {
  return Array.from(new Set(arr));
}

function diffInNights(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

function clampInt(value: string | null, min: number, max: number, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
