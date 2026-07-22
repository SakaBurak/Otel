import { NextRequest, NextResponse } from "next/server";
import { historyStore } from "@/lib/history";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/price-history?hotelId=...&checkInDate=...&checkOutDate=...&adults=1&currency=EUR
 * Belirli bir otel + konaklama icin zaman serisi fiyat gecmisini dondurur.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const hotelId = sp.get("hotelId")?.trim();
  const checkInDate = sp.get("checkInDate")?.trim();
  const checkOutDate = sp.get("checkOutDate")?.trim();
  const currency = sp.get("currency")?.trim();
  const adults = Number.parseInt(sp.get("adults") ?? "1", 10) || 1;

  if (!hotelId || !checkInDate || !checkOutDate || !currency) {
    return NextResponse.json(
      { error: "hotelId, checkInDate, checkOutDate ve currency gerekli." },
      { status: 400 },
    );
  }

  try {
    const points = await historyStore.query({
      hotelId,
      checkInDate,
      checkOutDate,
      adults,
      currency,
    });
    return NextResponse.json({ points });
  } catch {
    return NextResponse.json({ error: "Fiyat geçmişi okunamadı." }, { status: 500 });
  }
}
