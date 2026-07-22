import "server-only";
import { promises as fs } from "fs";
import path from "path";

/**
 * Fiyat gecmisi deposu.
 *
 * Depolama, `HistoryStore` arayuzunun arkasinda soyutlanmistir; boylece
 * ileride bir veritabanina (SQLite/Postgres) gecerken yalnizca yeni bir
 * uygulama yazip `historyStore` degiskenini degistirmek yeterli olur.
 * Kayit semasi (PriceSnapshot) bilerek "duz" tutulmustur; bir SQL tablosunun
 * satirlarina birebir eslesir.
 */

/** Tek bir fiyat anlik goruntusu (bir DB satirina karsilik gelir). */
export interface PriceSnapshot {
  hotelId: string;
  hotelName: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
  /** `currency` cinsinden en dusuk fiyat. */
  price: number;
  /** En dusuk fiyati veren kaynak (orn. "Booking.com", "Google Hotels"). */
  source: string;
  /** ISO zaman damgasi. */
  capturedAt: string;
}

export interface HistoryQuery {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
}

export interface HistoryPoint {
  capturedAt: string;
  price: number;
  currency: string;
  source: string;
}

export interface HistoryStore {
  record(snapshots: PriceSnapshot[]): Promise<void>;
  query(q: HistoryQuery): Promise<HistoryPoint[]>;
}

function keyOf(r: {
  hotelId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  currency: string;
}): string {
  return `${r.hotelId}|${r.checkInDate}|${r.checkOutDate}|${r.adults}|${r.currency}`;
}

// Ayni anahtar icin bu araliktan daha sik kayit tutma (spam engelleme).
const MIN_INTERVAL_MS = 5 * 60 * 1000;
// Dosyada tutulacak toplam kayit ust siniri.
const MAX_RECORDS = 20_000;

/** JSON dosyasi tabanli depo. */
class JsonHistoryStore implements HistoryStore {
  private filePath = path.join(process.cwd(), "data", "price-history.json");
  // Yazma islemlerini seri hale getirmek icin basit kuyruk.
  private chain: Promise<unknown> = Promise.resolve();

  private async readAll(): Promise<PriceSnapshot[]> {
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      return JSON.parse(raw) as PriceSnapshot[];
    } catch {
      return [];
    }
  }

  private async writeAll(records: PriceSnapshot[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, JSON.stringify(records), "utf8");
  }

  record(snapshots: PriceSnapshot[]): Promise<void> {
    const task = this.chain.then(async () => {
      if (snapshots.length === 0) return;
      const all = await this.readAll();

      // Anahtar bazinda en son kayit zamanini bul.
      const lastAt = new Map<string, number>();
      for (const r of all) {
        const t = Date.parse(r.capturedAt);
        const k = keyOf(r);
        if (!lastAt.has(k) || t > (lastAt.get(k) ?? 0)) lastAt.set(k, t);
      }

      const now = Date.now();
      const toAdd = snapshots.filter((s) => {
        const last = lastAt.get(keyOf(s));
        return last === undefined || now - last >= MIN_INTERVAL_MS;
      });
      if (toAdd.length === 0) return;

      const merged = all.concat(toAdd);
      const trimmed =
        merged.length > MAX_RECORDS ? merged.slice(merged.length - MAX_RECORDS) : merged;
      await this.writeAll(trimmed);
    });
    // Zincir hatalarda kirilmasin.
    this.chain = task.catch(() => {});
    return task;
  }

  async query(q: HistoryQuery): Promise<HistoryPoint[]> {
    const all = await this.readAll();
    const k = keyOf(q);
    return all
      .filter((r) => keyOf(r) === k)
      .sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt))
      .map((r) => ({
        capturedAt: r.capturedAt,
        price: r.price,
        currency: r.currency,
        source: r.source,
      }));
  }
}

export const historyStore: HistoryStore = new JsonHistoryStore();
