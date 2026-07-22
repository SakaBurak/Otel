import "server-only";
import { cached } from "./cache";

/**
 * Ucretsiz, anahtarsiz doviz kuru kaynagi (open.er-api.com) ile
 * fiyatlari tek para birimine cevirir. Kurlar 6 saat onbelleklenir.
 */

const RATES_TTL_MS = 6 * 60 * 60 * 1000;

interface ErApiResponse {
  result?: string;
  base_code?: string;
  rates?: Record<string, number>;
}

async function getRates(base: string): Promise<Record<string, number> | null> {
  try {
    return await cached(`fx:${base}`, RATES_TTL_MS, async () => {
      const res = await fetch(`https://open.er-api.com/v6/latest/${base}`, { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as ErApiResponse | null;
      if (!res.ok || json?.result !== "success" || !json.rates) {
        throw new Error("Kur verisi alinamadi.");
      }
      return json.rates;
    });
  } catch {
    return null;
  }
}

/**
 * `amount` degerini `from` para biriminden `to` para birimine cevirir.
 * Kur alinamazsa null doner (cagiran taraf orijinal degeri kullanmali).
 */
export async function convert(amount: number, from: string, to: string): Promise<number | null> {
  if (from === to) return amount;
  const rates = await getRates(from);
  const rate = rates?.[to];
  if (rate === undefined) return null;
  return Math.round(amount * rate * 100) / 100;
}

/**
 * Bir para biriminden hedefe donusum carpanini dondurur (tek kur cagrisi).
 * Toplu donusum icin daha verimlidir.
 */
export async function getRate(from: string, to: string): Promise<number | null> {
  if (from === to) return 1;
  const rates = await getRates(from);
  return rates?.[to] ?? null;
}
