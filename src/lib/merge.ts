import type { HotelComparison, PriceQuote, RawHotel } from "./types";

/**
 * Farkli kaynaklardan (Booking.com, Google Hotels) gelen otel listelerini,
 * otel adina gore eslestirerek tek bir karsilastirma listesine birlestirir.
 */
export function mergeHotels(sources: RawHotel[][]): HotelComparison[] {
  const merged: Array<{ key: string; hotel: HotelComparison }> = [];

  for (const list of sources) {
    for (const raw of list) {
      if (!raw.name || raw.quotes.length === 0) continue;
      const key = normalizeName(raw.name);
      if (!key) continue;

      const existing = findMatch(merged, key);
      if (existing) {
        mergeInto(existing.hotel, raw);
      } else {
        merged.push({ key, hotel: toComparison(raw) });
      }
    }
  }

  const hotels = merged.map(({ hotel }) => finalize(hotel));
  hotels.sort((a, b) => sortKey(a.cheapest) - sortKey(b.cheapest));
  return hotels;
}

/** Karsilastirma icin oncelikle cevrilmis fiyati kullan. */
export function sortKey(q: PriceQuote): number {
  return q.convertedPrice ?? q.comparablePrice;
}

function toComparison(raw: RawHotel): HotelComparison {
  return {
    id: normalizeName(raw.name),
    name: raw.name,
    address: raw.address,
    latitude: raw.latitude,
    longitude: raw.longitude,
    hotelClass: raw.hotelClass,
    rating: raw.rating,
    reviews: raw.reviews,
    thumbnail: raw.thumbnail,
    quotes: [...raw.quotes],
    // finalize() icinde yeniden hesaplanir.
    cheapest: raw.quotes[0],
    sourceCount: 0,
  };
}

function mergeInto(hotel: HotelComparison, raw: RawHotel) {
  hotel.quotes.push(...raw.quotes);
  hotel.address ??= raw.address;
  hotel.latitude ??= raw.latitude;
  hotel.longitude ??= raw.longitude;
  hotel.hotelClass ??= raw.hotelClass;
  hotel.rating ??= raw.rating;
  hotel.reviews ??= raw.reviews;
  hotel.thumbnail ??= raw.thumbnail;
}

function finalize(hotel: HotelComparison): HotelComparison {
  const quotes = dedupeQuotes(hotel.quotes).sort((a, b) => sortKey(a) - sortKey(b));
  const sources = new Set(quotes.map((q) => q.source.toLowerCase()));
  return {
    ...hotel,
    quotes,
    cheapest: quotes[0],
    sourceCount: sources.size,
  };
}

function dedupeQuotes(quotes: PriceQuote[]): PriceQuote[] {
  const seen = new Set<string>();
  const out: PriceQuote[] = [];
  for (const q of quotes) {
    const key = `${q.source.toLowerCase()}|${q.currency}|${q.comparablePrice}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

/** Basit isim eslestirme: onceki kayitlarda ayni/kapsayan bir ad ara. */
function findMatch(
  merged: Array<{ key: string; hotel: HotelComparison }>,
  key: string,
): { key: string; hotel: HotelComparison } | undefined {
  for (const entry of merged) {
    if (entry.key === key) return entry;
    if (isContainmentMatch(entry.key, key)) return entry;
  }
  return undefined;
}

function isContainmentMatch(a: string, b: string): boolean {
  if (a.length < 6 || b.length < 6) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  // Kisa ad uzun adin icinde tam olarak geciyorsa ayni otel kabul et.
  return long.includes(short) && short.length / long.length >= 0.5;
}

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // aksanlari kaldir
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
