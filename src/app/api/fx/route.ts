import { NextRequest, NextResponse } from "next/server";
import { getRate } from "@/lib/fx";

/**
 * Istemci tarafi cevrim icin kur oranlari dondurur.
 * Ornek: /api/fx?to=EUR&from=TRY,USD  ->  { rates: { TRY: 0.028, USD: 0.92 } }
 * Hedef ile ayni olan para birimi 1 doner. Alinamayan kur null olarak isaretlenir.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const to = (searchParams.get("to") || "").toUpperCase().trim();
  const fromParam = searchParams.get("from") || "";

  if (!to) {
    return NextResponse.json({ error: "'to' parametresi gerekli." }, { status: 400 });
  }

  const froms = Array.from(
    new Set(
      fromParam
        .split(",")
        .map((c) => c.toUpperCase().trim())
        .filter(Boolean),
    ),
  );

  const rates: Record<string, number | null> = {};
  await Promise.all(
    froms.map(async (from) => {
      rates[from] = await getRate(from, to);
    }),
  );

  return NextResponse.json(
    { base: to, rates },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
