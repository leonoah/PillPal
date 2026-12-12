"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { EVENT_KINDS, EventCard, occurrences } from "./Events";
import { addDays, DAY_SHORT, dateKey, dosesForDate } from "@/lib/schedule";
import type { CareEvent, HouseholdData } from "@/lib/types";

export type CalView = "week" | "month" | "year";

const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];

type DayStatus = "ok" | "miss" | "partial" | "planned" | null;

/** How a day looks on the calendar: all given, something missed, in progress, or just planned. */
function dayStatus(data: HouseholdData, date: string, today: string, now: Date): DayStatus {
  const doses = dosesForDate(data, date, now);
  if (!doses.length) return null;
  const given = doses.filter((d) => d.state === "given").length;
  if (date > today) return "planned";
  if (given === doses.length) return "ok";
  if (date < today) return "miss";
  return "partial";
}

const STATUS_STYLE: Record<Exclude<DayStatus, null>, { bg: string; fg: string }> = {
  ok: { bg: "#d8f5df", fg: "#1f7a36" },
  miss: { bg: "#ffe1d6", fg: "#c93400" },
  partial: { bg: "#e0eeff", fg: "#0058b0" },
  planned: { bg: "#f0f0f3", fg: "#1d1d1f" },
};

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export function parseMonthKey(k: string | null, fallback: Date): Date {
  const m = k && /^(\d{4})-(\d{2})$/.exec(k);
  return m ? new Date(+m[1], +m[2] - 1, 1) : new Date(fallback.getFullYear(), fallback.getMonth(), 1);
}

/** The view switcher and prev/next arrows shared by the three views. */
export function CalendarHeader({
  base,
  view,
  label,
  prevHref,
  nextHref,
  anchor,
}: {
  base: string;
  view: CalView;
  label: string;
  prevHref: string;
  nextHref: string;
  anchor: Date;
}) {
  const hrefFor = (v: CalView) =>
    v === "week"
      ? `${base}/week?w=${dateKey(anchor)}`
      : v === "month"
        ? `${base}/week?v=month&m=${monthKey(anchor)}`
        : `${base}/week?v=year&y=${anchor.getFullYear()}`;
  return (
    <header className="mb-5 px-1">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[15px] font-semibold text-muted">{label}</p>
          <h1 className="text-[34px] font-extrabold tracking-tight">יומן</h1>
        </div>
        <div className="flex gap-1 pb-2">
          <Link href={prevHref} className="btn btn-quiet h-9 w-9" aria-label="הקודם">
            <ChevronRight size={20} />
          </Link>
          <Link href={nextHref} className="btn btn-quiet h-9 w-9" aria-label="הבא">
            <ChevronLeft size={20} />
          </Link>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 rounded-xl bg-line/70 p-0.5 text-[15px] font-semibold">
        {(
          [
            ["week", "שבוע"],
            ["month", "חודש"],
            ["year", "שנה"],
          ] as const
        ).map(([v, l]) => (
          <Link
            key={v}
            href={hrefFor(v)}
            replace
            className={`rounded-[10px] py-1.5 text-center ${view === v ? "bg-white shadow-sm" : "text-muted"}`}
          >
            {l}
          </Link>
        ))}
      </div>
    </header>
  );
}

function monthCells(month: Date): (string | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let i = 0; i < days; i++) cells.push(dateKey(addDays(first, i)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

function Legend() {
  const items: [string, string][] = [
    [STATUS_STYLE.ok.bg, "הכול ניתן"],
    [STATUS_STYLE.miss.bg, "משהו לא ניתן"],
    [STATUS_STYLE.planned.bg, "מתוכנן"],
  ];
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(([c, l]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded" style={{ background: c }} /> {l}
        </span>
      ))}
      {(Object.keys(EVENT_KINDS) as (keyof typeof EVENT_KINDS)[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: EVENT_KINDS[k].hex }} /> {EVENT_KINDS[k].label}
        </span>
      ))}
    </div>
  );
}

export function MonthView({ data, month, now, base }: { data: HouseholdData; month: Date; now: Date; base: string }) {
  const today = dateKey(now);
  const cells = useMemo(() => monthCells(month), [month]);
  const from = dateKey(month);
  const to = dateKey(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  const events = useMemo(() => occurrences(data.events ?? [], from, to), [data, from, to]);
  const byDay = new Map<string, CareEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  return (
    <>
      <div className="card p-2">
        <div className="grid grid-cols-7 pb-1 text-center text-xs text-muted">
          {DAY_SHORT.map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const st = dayStatus(data, d, today, now);
            const style = st ? STATUS_STYLE[st] : null;
            const evs = byDay.get(d) ?? [];
            return (
              <Link
                key={d}
                href={`${base}?d=${d}`}
                className={`flex aspect-square flex-col items-center justify-center rounded-xl text-[15px] font-semibold ${
                  d === today ? "ring-2 ring-accent" : ""
                }`}
                style={{ background: style?.bg, color: style?.fg }}
              >
                {+d.slice(8)}
                <span className="mt-0.5 flex h-1.5 gap-0.5">
                  {evs.slice(0, 3).map((e) => (
                    <span key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: EVENT_KINDS[e.kind].hex }} />
                  ))}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      <Legend />
      {events.length > 0 && (
        <section className="mt-5 space-y-2.5">
          <h2 className="px-1 text-[17px] font-bold">בדיקות, טיפולים וביקורות בחודש</h2>
          {events.map((ev) => (
            <EventCard key={`${ev.id}_${ev.date}`} ev={ev} showDate />
          ))}
        </section>
      )}
    </>
  );
}

export function YearView({ data, year, now, base }: { data: HouseholdData; year: number; now: Date; base: string }) {
  const today = dateKey(now);
  const status = useMemo(() => {
    const m = new Map<string, DayStatus>();
    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = addDays(d, 1)) {
      const k = dateKey(d);
      m.set(k, dayStatus(data, k, today, now));
    }
    return m;
  }, [data, year, today, now]);
  const events = useMemo(() => occurrences(data.events ?? [], `${year}-01-01`, `${year + 1}-01-01`), [data, year]);
  const eventDays = new Map<string, CareEvent>();
  for (const e of events) if (!eventDays.has(e.date)) eventDays.set(e.date, e);

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {MONTHS.map((name, mi) => {
          const month = new Date(year, mi, 1);
          const isThis = now.getFullYear() === year && now.getMonth() === mi;
          return (
            <Link
              key={name}
              href={`${base}/week?v=month&m=${monthKey(month)}`}
              className={`card p-2 ${isThis ? "ring-2 ring-accent" : ""}`}
            >
              <div className={`mb-1 text-center text-[13px] font-bold ${isThis ? "text-accent" : ""}`}>{name}</div>
              <div className="grid grid-cols-7 gap-[2px]">
                {monthCells(month).map((d, i) => {
                  if (!d) return <span key={i} className="aspect-square" />;
                  const st = status.get(d);
                  const ev = eventDays.get(d);
                  return (
                    <span
                      key={d}
                      className="relative aspect-square rounded-[3px]"
                      style={{
                        background: st ? STATUS_STYLE[st].bg : "#f5f5f7",
                        outline: d === today ? "1.5px solid #0071e3" : undefined,
                      }}
                    >
                      {ev && (
                        <span
                          className="absolute inset-[25%] rounded-full"
                          style={{ background: EVENT_KINDS[ev.kind].hex }}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            </Link>
          );
        })}
      </div>
      <Legend />
    </>
  );
}
