/**
 * Aranan sehri bir arka plan temasina eslestirir (deniz / dag / sehir).
 * Elle hazirlanmis pop\u00fcler destinasyon listesi kullanir; eslesmeyenlerde
 * varsayilan (tropikal) temaya duser.
 */

export type BackgroundTheme = "beach" | "mountain" | "city" | "default";

export const THEME_IMAGE: Record<BackgroundTheme, string> = {
  beach: "/vacation-pano.png",
  mountain: "/mountain-pano.png",
  city: "/city-pano.png",
  default: "/vacation-pano.png",
};

/** Turkce karakterleri sadelestirip kucuk harfe cevirir. */
function normalize(input: string): string {
  return input
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .replaceAll("ş", "s")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z\s]/g, " ")
    .trim();
}

// Anahtar kelimeler normalize edilmis halde tutulur.
const BEACH = [
  "antalya", "bodrum", "marmaris", "fethiye", "kas", "cesme", "izmir", "kusadasi",
  "alanya", "side", "kemer", "didim", "mugla", "mersin", "belek",
  "miami", "cancun", "barcelona", "nice", "malaga", "ibiza", "palma", "mallorca",
  "santorini", "mykonos", "crete", "rhodes", "dubai", "bali", "phuket", "maldives",
  "maldivler", "honolulu", "hawaii", "rio de janeiro", "goa", "male", "sharm",
  "hurghada", "tenerife", "cannes", "valencia", "lisbon", "lizbon", "sicily",
];

const MOUNTAIN = [
  "erzurum", "bolu", "kayseri", "erciyes", "uludag", "bursa", "kars", "sarikamis",
  "kastamonu", "artvin", "rize", "trabzon", "gumushane", "bingol",
  "zermatt", "innsbruck", "chamonix", "aspen", "denver", "interlaken", "grenoble",
  "davos", "andermatt", "cortina", "garmisch", "banff", "queenstown", "salzburg",
  "lucerne", "luzern", "geneva", "cenevre", "kitzbuhel", "st moritz", "bariloche",
];

const CITY = [
  "istanbul", "ankara", "izmit", "eskisehir", "konya", "gaziantep",
  "paris", "londra", "london", "new york", "tokyo", "tokyo", "berlin", "roma",
  "rome", "madrid", "amsterdam", "prag", "prague", "vienna", "viyana", "budapest",
  "budapeste", "milan", "milano", "munich", "munih", "frankfurt", "brussels",
  "brüksel", "bruksel", "kopenhag", "copenhagen", "stockholm", "oslo", "helsinki",
  "moscow", "moskova", "beijing", "pekin", "shanghai", "seoul", "singapore",
  "singapur", "hong kong", "chicago", "boston", "toronto", "washington", "warsaw",
  "varsova", "athens", "atina", "dublin", "manchester", "koln", "cologne", "zurich",
];

function matchList(cityNorm: string, list: string[]): boolean {
  return list.some((k) => cityNorm === k || cityNorm.includes(k));
}

export function resolveCityTheme(city: string | undefined | null): BackgroundTheme {
  if (!city) return "default";
  const norm = normalize(city);
  if (!norm) return "default";
  if (matchList(norm, BEACH)) return "beach";
  if (matchList(norm, MOUNTAIN)) return "mountain";
  if (matchList(norm, CITY)) return "city";
  return "default";
}
