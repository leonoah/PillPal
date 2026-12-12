export type RouteKey =
  | "capsule"
  | "tablet"
  | "oral_syringe"
  | "subcutaneous"
  | "liquid"
  | "drops"
  | "inhaler"
  | "ointment";

export type ConditionKey = "none" | "with_food" | "empty_stomach";

/** A medication in Amit's cabinet. Chosen once, reused every week. */
export interface Medication {
  id: string;
  name: string;
  nameEn?: string;
  /** Ministry of Health registration number, when picked from the registry. */
  regNum?: string;
  route: RouteKey;
  color: string; // key from COLORS
  icon: string; // key from MED_ICONS
  condition: ConditionKey;
  note?: string;
  createdAt: string;
  /** Removed from "my meds". Kept so the history still shows its name. */
  archived?: boolean;
}

/**
 * One scheduled time of one medication, valid for a time range.
 * A dose change "from now" closes the current item (end = now) and opens a new one.
 * Past doses are therefore never rewritten.
 */
export interface PlanItem {
  id: string;
  medId: string;
  time: string; // "HH:MM"
  dose: string; // free text: "5 מ\"ל", "חצי כדור"
  days: number[]; // 0 = Sunday ... 6 = Saturday
  /** Days of the month (1-31). When set, the item repeats on these dates and `days` is ignored. */
  monthDays?: number[];
  start: string; // ISO datetime, inclusive
  end: string | null; // ISO datetime, exclusive; null = open ended
}

export type LogStatus = "given" | "vomited" | "refused";

export interface DoseLog {
  id: string; // `${date}_${itemId}`
  date: string; // YYYY-MM-DD (local)
  itemId: string;
  medId: string;
  status: LogStatus;
  by: string; // who marked it ("עמית", "אבא"...)
  at: string; // ISO datetime of marking
}

export interface Settings {
  childName: string;
  whatsappNumbers: string[];
  /** Also send WhatsApp when each dose is due, not only when it is still unmarked after parentAlertMinutes. */
  whatsappEveryDose?: boolean;
  parentAlertMinutes: number;
  lateWindowHours: number;
}

export const DEFAULT_SETTINGS: Settings = {
  childName: "עמית",
  whatsappNumbers: [],
  parentAlertMinutes: 30,
  lateWindowHours: 3,
};

export type EventKind = "test" | "treatment" | "checkup";

/** A planned appointment: a test (blood test, scan), a treatment, or a follow-up visit. */
export interface CareEvent {
  id: string;
  kind: EventKind;
  title: string; // "בדיקת דם", "ביקורת אצל ד״ר כהן"
  date: string; // YYYY-MM-DD
  time: string; // "HH:MM", or "" when only the day is known
  place?: string;
  note?: string;
  /** 1 = every week, 2 = every two weeks, from `date` on. Missing = once. */
  repeatWeeks?: 1 | 2;
  /** Last day of a repeating series (YYYY-MM-DD, inclusive). Missing = no end. */
  repeatUntil?: string;
  createdAt: string;
}

export interface HouseholdData {
  meds: Medication[];
  items: PlanItem[];
  logs: DoseLog[];
  events: CareEvent[];
  settings: Settings;
}
