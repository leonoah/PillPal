import { dateKey, dosesForDate } from "./schedule";
import type { HouseholdData, PlanItem } from "./types";

export const TIME_ZONE = "Asia/Jerusalem";

/**
 * The server runs in UTC but the schedule is in Israeli wall-clock time.
 * Returns a Date whose local fields equal the current Israeli wall clock,
 * plus the shift needed to move real instants into that frame.
 */
export function israelClock(real = new Date()): { now: Date; shiftMs: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(real)
      .map((p) => [p.type, p.value]),
  );
  const now = new Date(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return { now, shiftMs: now.getTime() - real.getTime() };
}

function shift(iso: string | null, ms: number): string | null {
  return iso ? new Date(new Date(iso).getTime() + ms).toISOString() : null;
}

export interface Reminder {
  doseKey: string;
  stage: number;
  title: string;
  body: string;
  urgent: boolean;
  medName: string;
  dose: string;
  time: string;
  /** Minutes since the dose time. */
  minutes: number;
}

/** Minutes after the dose time at which a reminder goes out, while the dose is not marked. */
export function reminderStages(parentAlertMinutes: number): number[] {
  return [...new Set([0, 15, parentAlertMinutes, 60, 90, 120, 150])].sort((a, b) => a - b);
}

/** Which reminders are due right now, given the stages already sent for each dose. */
export function dueReminders(
  data: HouseholdData,
  sent: Record<string, number[]>,
  real = new Date(),
): Reminder[] {
  const { now, shiftMs } = israelClock(real);
  const shifted: HouseholdData = {
    ...data,
    items: data.items.map((i): PlanItem => ({ ...i, start: shift(i.start, shiftMs)!, end: shift(i.end, shiftMs) })),
  };
  const out: Reminder[] = [];
  const stages = reminderStages(data.settings.parentAlertMinutes);
  for (const d of dosesForDate(shifted, dateKey(now), now)) {
    if (d.log || d.state === "missed" || d.state === "upcoming") continue;
    const minutes = (now.getTime() - d.when.getTime()) / 60_000;
    if (minutes < 0) continue;
    // Only the latest stage that has passed; earlier missed stages are not sent in a burst.
    const stage = stages.filter((s) => s <= minutes).at(-1);
    if (stage === undefined || (sent[d.key] ?? []).includes(stage)) continue;
    const what = `${d.med.name} · ${d.item.dose}`;
    const urgent = stage >= data.settings.parentAlertMinutes;
    out.push({
      doseKey: d.key,
      stage,
      urgent,
      medName: d.med.name,
      dose: d.item.dose,
      time: d.time,
      minutes: Math.round(minutes),
      title: stage === 0 ? `💊 הגיע הזמן (${d.time})` : urgent ? `⚠️ עדיין לא סומן (${d.time})` : `🔔 תזכורת (${d.time})`,
      body: stage === 0 ? `${what} ל${data.settings.childName}` : `${what} · עברו ${Math.round(minutes)} דקות`,
    });
  }
  return out;
}

/** The WhatsApp text: a friendly line to the child and a one-tap link that marks the dose. */
export function whatsappText(r: Reminder, childName: string, markUrl: string): string {
  const what = `${r.medName}${r.dose ? ` (${r.dose})` : ""}`;
  const line =
    r.stage === 0
      ? `היי ${childName}, מזכירים לך לקחת את התרופה ${what} 💊`
      : `היי ${childName}, עוד לא סימנת שלקחת את התרופה ${what} של ${r.time} 💊`;
  return `${line}\n\nלקחת? לחיצה כאן מסמנת ✅\n${markUrl}`;
}
