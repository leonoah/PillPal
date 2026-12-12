import type { DoseLog, HouseholdData, Medication, PlanItem } from "./types";

export const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
export const DAY_SHORT = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

/** Local YYYY-MM-DD. */
export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function at(dateKeyStr: string, time: string): Date {
  const d = parseDateKey(dateKeyStr);
  const [h, min] = time.split(":").map(Number);
  d.setHours(h, min, 0, 0);
  return d;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Sunday 00:00 of the week containing d. */
export function weekStart(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - x.getDay());
  return x;
}

export function formatLongDate(d: Date): string {
  return new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function formatShortDate(d: Date): string {
  return new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "numeric" }).format(d);
}

export function formatTime(d: Date): string {
  return new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

export function weekLabel(start: Date): string {
  const end = addDays(start, 6);
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

/** Is the item in force at this exact moment? */
export function activeAt(item: PlanItem, moment: Date): boolean {
  const t = moment.getTime();
  if (new Date(item.start).getTime() > t) return false;
  if (item.end && new Date(item.end).getTime() <= t) return false;
  return true;
}

/** Does the item have any validity inside [from, to)? */
export function overlaps(item: PlanItem, from: Date, to: Date): boolean {
  const s = new Date(item.start).getTime();
  const e = item.end ? new Date(item.end).getTime() : Infinity;
  return s < to.getTime() && e > from.getTime();
}

export type DoseState = "given" | "vomited" | "refused" | "upcoming" | "due" | "late" | "missed";

export interface DoseInstance {
  key: string; // `${date}_${itemId}`
  date: string;
  time: string;
  when: Date;
  item: PlanItem;
  med: Medication;
  log?: DoseLog;
  state: DoseState;
  /** For "late": minutes left in the late window. */
  minutesLeft?: number;
}

/** All doses scheduled on a given local date, sorted by time. */
export function dosesForDate(data: HouseholdData, date: string, now: Date): DoseInstance[] {
  const weekday = parseDateKey(date).getDay();
  const monthDay = parseDateKey(date).getDate();
  const medsById = new Map(data.meds.map((m) => [m.id, m]));
  const logsById = new Map(data.logs.map((l) => [l.id, l]));
  const lateMs = data.settings.lateWindowHours * 3600_000;
  const out: DoseInstance[] = [];
  for (const item of data.items) {
    if (item.monthDays?.length ? !item.monthDays.includes(monthDay) : !item.days.includes(weekday)) continue;
    const when = at(date, item.time);
    if (!activeAt(item, when)) continue;
    const med = medsById.get(item.medId);
    if (!med) continue;
    const key = `${date}_${item.id}`;
    const log = logsById.get(key);
    // Stopped the same day, before anyone marked this dose: it is no longer expected.
    if (!log && item.end && dateKey(new Date(item.end)) === date) continue;
    let state: DoseState;
    let minutesLeft: number | undefined;
    const diff = now.getTime() - when.getTime();
    if (log) state = log.status;
    else if (diff < -30 * 60_000) state = "upcoming";
    else if (diff < 15 * 60_000) state = "due";
    else if (diff < lateMs) {
      state = "late";
      minutesLeft = Math.ceil((lateMs - diff) / 60_000);
    } else state = "missed";
    out.push({ key, date, time: item.time, when, item, med, log, state, minutesLeft });
  }
  out.sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
  return out;
}

export function groupByTime(doses: DoseInstance[]): { time: string; doses: DoseInstance[] }[] {
  const groups = new Map<string, DoseInstance[]>();
  for (const d of doses) {
    if (!groups.has(d.time)) groups.set(d.time, []);
    groups.get(d.time)!.push(d);
  }
  return [...groups.entries()].map(([time, doses]) => ({ time, doses }));
}

export function partOfDay(time: string): { label: string; emoji: string } {
  const h = Number(time.slice(0, 2));
  if (h < 11) return { label: "בוקר", emoji: "🌅" };
  if (h < 16) return { label: "צהריים", emoji: "☀️" };
  if (h < 20) return { label: "ערב", emoji: "🌇" };
  return { label: "לילה", emoji: "🌙" };
}

/** Items that make up the plan of a week, one per (med, time), latest version wins. */
export function itemsForWeek(items: PlanItem[], start: Date): PlanItem[] {
  const end = addDays(start, 7);
  const byKey = new Map<string, PlanItem>();
  for (const it of items) {
    if (!overlaps(it, start, end)) continue;
    const k = `${it.medId}@${it.time}`;
    const prev = byKey.get(k);
    if (!prev || prev.start < it.start) byKey.set(k, it);
  }
  return [...byKey.values()].sort((a, b) => a.time.localeCompare(b.time));
}

/** Weeks (by Sunday) that had any plan, newest first. */
export function weeksWithPlans(items: PlanItem[], before: Date, limit = 12): Date[] {
  const out: Date[] = [];
  let w = weekStart(addDays(before, -7));
  for (let i = 0; i < 52 && out.length < limit; i++) {
    if (itemsForWeek(items, w).length) out.push(w);
    w = addDays(w, -7);
  }
  return out;
}

/** The moment from which an edit to a week takes effect: never in the past. */
export function effectiveFrom(weekStartDate: Date, now: Date): Date {
  return weekStartDate.getTime() > now.getTime() ? weekStartDate : now;
}

/** "כל יום", "א׳ ג׳ ה׳" or "ב־1 וב־15 בחודש": how an item repeats, for labels. */
export function repeatLabel(item: Pick<PlanItem, "days" | "monthDays">): string {
  if (item.monthDays?.length) {
    const ds = [...item.monthDays].sort((a, b) => a - b);
    return `ב־${ds.join(", ")} בחודש`;
  }
  if (item.days.length === 7) return "כל יום";
  return [...item.days].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join(" ");
}
