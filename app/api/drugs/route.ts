import { NextResponse, type NextRequest } from "next/server";
import type { RouteKey } from "@/lib/types";

/**
 * Proxy to the Israeli Ministry of Health drug registry (israeldrugs.health.gov.il).
 * It has no official API; this is the endpoint the registry's own site calls.
 * It may change without notice, so every failure returns an empty list and the
 * app always offers manual entry.
 */
const ENDPOINT = "https://israeldrugs.health.gov.il/GovServiceList/IDRServer/SearchByName";

export interface DrugHit {
  regNum: string;
  he: string;
  en: string;
  form: string;
  route: RouteKey | null;
}

interface RawDrug {
  dragRegNum?: string;
  dragHebName?: string;
  dragEnName?: string;
  dosageForm?: string;
  dosageFormEng?: string;
  iscanceled?: boolean;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ results: [] });
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ val: q, prescription: false, healthServices: false, pageIndex: 1, orderBy: 0 }),
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`registry ${res.status}`);
    const json = (await res.json()) as { results?: RawDrug[] };
    const seen = new Set<string>();
    const results: DrugHit[] = [];
    for (const d of json.results ?? []) {
      if (!d.dragRegNum || d.iscanceled || seen.has(d.dragRegNum)) continue;
      seen.add(d.dragRegNum);
      results.push({
        regNum: d.dragRegNum,
        he: (d.dragHebName ?? "").trim(),
        en: (d.dragEnName ?? "").trim(),
        form: (d.dosageForm ?? d.dosageFormEng ?? "").trim(),
        route: guessRoute(`${d.dosageFormEng ?? ""} ${d.dosageForm ?? ""}`),
      });
      if (results.length >= 20) break;
    }
    return NextResponse.json(
      { results },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch (e) {
    console.error("drug registry lookup failed", e);
    return NextResponse.json({ results: [], unavailable: true });
  }
}

function guessRoute(form: string): RouteKey | null {
  const f = form.toUpperCase();
  if (/CAPS|כמוס/.test(f)) return "capsule";
  if (/TAB|טבלי|קפלי/.test(f)) return "tablet";
  if (/INJ|הזרק|זריק/.test(f)) return "subcutaneous";
  if (/DROP|טיפ/.test(f)) return "drops";
  if (/INHAL|AEROSOL|משאף|אינהל/.test(f)) return "inhaler";
  if (/CREAM|OINT|GEL|משחה|קרם|ג'ל/.test(f)) return "ointment";
  if (/SYRUP|סירופ/.test(f)) return "liquid";
  if (/SUSP|SOLUTION|ORAL|תרחיף|תמיסה/.test(f)) return "oral_syringe";
  return null;
}
