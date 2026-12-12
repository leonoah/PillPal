import type { RouteKey } from "./types";

/** One registered drug from the Ministry of Health list, bundled with the app as /drugs.json. */
export interface Drug {
  regNum: string;
  he: string;
  en: string;
  form: string;
  route: RouteKey | null;
  /** Active ingredients, e.g. "PARACETAMOL". */
  active: string;
}

/** Compact row in drugs.json: [regNum, he, en, form, route, active]. Built by scripts/convert-drugs.py. */
type Row = [string, string, string, string, RouteKey | "", string];

export interface Indexed {
  drug: Drug;
  he: string;
  en: string;
  active: string;
}

let catalog: Promise<Indexed[]> | null = null;

export function loadCatalog(): Promise<Indexed[]> {
  catalog ??= fetch("/drugs.json")
    .then((r) => (r.ok ? (r.json() as Promise<Row[]>) : []))
    .then((rows) =>
      rows.map(([regNum, he, en, form, route, active]) => {
        const drug: Drug = { regNum, he, en, form, route: route || null, active: active ?? "" };
        return { drug, he: normalize(he), en: normalize(en), active: normalize(active ?? "") };
      }),
    )
    .catch(() => []);
  return catalog;
}

const FINALS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** Lowercase, drop niqqud and punctuation, unify Hebrew final letters. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[֑-ׇ]/g, "")
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[^a-z0-9א-ת]+/g, " ")
    .trim();
}

/**
 * Edit distance between the query and the closest-length prefix of the word,
 * so "augmetin" still finds "augmentin" while the user is still typing.
 */
function prefixDistance(q: string, word: string, max: number): number {
  let best = Infinity;
  const prev = new Array(q.length + 1);
  const cur = new Array(q.length + 1);
  for (let i = 0; i <= q.length; i++) prev[i] = i;
  // dp over word letters (rows) and query letters (cols); track distance of full query to each word prefix
  best = prev[q.length];
  for (let j = 1; j <= Math.min(word.length, q.length + max); j++) {
    cur[0] = j;
    let rowMin = cur[0];
    for (let i = 1; i <= q.length; i++) {
      const cost = q[i - 1] === word[j - 1] ? 0 : 1;
      cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + cost);
      rowMin = Math.min(rowMin, cur[i]);
    }
    best = Math.min(best, cur[q.length]);
    if (rowMin > max) break;
    for (let i = 0; i <= q.length; i++) prev[i] = cur[i];
  }
  return best;
}

function scoreName(q: string, name: string, words: string[]): number {
  if (!name) return 0;
  if (name === q) return 120;
  if (name.startsWith(q)) return 100 - Math.min(20, name.length - q.length);
  if (words.some((w) => w.startsWith(q))) return 80;
  if (q.length >= 3 && name.includes(q)) return 60;
  if (q.length < 3) return 0;
  const max = q.length >= 6 ? 2 : 1;
  let best = Infinity;
  for (const w of words) best = Math.min(best, prefixDistance(q, w, max));
  return best <= max ? 45 - best * 10 : 0;
}

/** Approximate search in Hebrew or English; best matches first. */
export async function searchDrugs(query: string, limit = 20): Promise<Drug[]> {
  return searchIn(await loadCatalog(), query, limit);
}

export function searchIn(all: Indexed[], query: string, limit = 20): Drug[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const scored: { d: Drug; s: number }[] = [];
  for (const it of all) {
    const heWords = it.he.split(" ");
    const enWords = it.en.split(" ");
    const s = Math.max(
      scoreName(q, it.he, heWords),
      scoreName(q, it.en, enWords),
      // generic name ("paracetamol") ranks below brand names
      scoreName(q, it.active, it.active.split(" ")) * 0.6,
    );
    if (s > 0) scored.push({ d: it.drug, s });
  }
  scored.sort((a, b) => b.s - a.s || a.d.he.length - b.d.he.length);
  const seen = new Set<string>();
  const out: Drug[] = [];
  for (const { d } of scored) {
    // the list has one row per package size; show each name + form once
    const k = `${d.he}|${d.form}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(d);
    if (out.length >= limit) break;
  }
  return out;
}
