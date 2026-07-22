import { NextRequest, NextResponse } from "next/server";
import { BookingError, searchDestination } from "@/lib/booking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/city?keyword=paris
 * Booking.com destinasyon aramasi ile sehir/bolge/otel onerileri dondurur.
 */
export async function GET(req: NextRequest) {
  const keyword = req.nextUrl.searchParams.get("keyword")?.trim();

  if (!keyword) {
    return NextResponse.json({ error: "'keyword' parametresi gerekli." }, { status: 400 });
  }

  try {
    const all = await searchDestination(keyword);
    // Sehir/bolge/otel tiplerini goster (havaalani vb. gizle).
    const allowed = new Set(["CITY", "REGION", "DISTRICT", "LANDMARK", "HOTEL"]);
    const results = all.filter((r) => !r.searchType || allowed.has(r.searchType)).slice(0, 10);
    return NextResponse.json({ results });
  } catch (err) {
    return handleError(err);
  }
}

function handleError(err: unknown) {
  if (err instanceof BookingError) {
    return NextResponse.json({ error: err.message }, { status: err.status || 502 });
  }
  console.error("/api/city beklenmeyen hata:", err);
  return NextResponse.json({ error: "Beklenmeyen bir hata oluştu." }, { status: 500 });
}
