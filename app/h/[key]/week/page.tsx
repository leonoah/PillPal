"use client";

import { Check, CircleHelp, History } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { CalendarHeader, monthKey, MonthView, parseMonthKey, YearView } from "@/components/CalendarViews";
import { EVENT_KINDS, EventCard, occurrences } from "@/components/Events";
import { colorOf, CONDITIONS, iconOf } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { MedBadge } from "@/components/MedBadge";
import {
  addDays, DAY_SHORT, dateKey, dosesForDate, parseDateKey, weekLabel, weekStart, type DoseInstance,
} from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { Medication } from "@/lib/types";

export default function WeekPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Week />
    </Suspense>
  );
}

function Week() {
  const { data, now, householdKey } = useStore();
  const params = useSearchParams();
  const start = weekStart(params.get("w") ? parseDateKey(params.get("w")!) : now);
  const base = `/h/${householdKey}`;
  const today = dateKey(now);

  const { days, times, cells, meds } = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => dateKey(addDays(start, i)));
    const cells = new Map<string, DoseInstance[]>();
    const times = new Set<string>();
    const medIds = new Set<string>();
    if (data) {
      for (const d of days) {
        for (const dose of dosesForDate(data, d, now)) {
          times.add(dose.time);
          medIds.add(dose.med.id);
          const k = `${d}|${dose.time}`;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k)!.push(dose);
        }
      }
    }
    const meds = data?.meds.filter((m) => medIds.has(m.id)) ?? [];
    return { days, times: [...times].sort(), cells, meds };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, now, start.getTime()]);

  if (!data) return <Loading />;

  const view = params.get("v");
  if (view === "month") {
    const month = parseMonthKey(params.get("m"), now);
    return (
      <main className="px-4 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <CalendarHeader
          base={base}
          view="month"
          label={`${["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"][month.getMonth()]} ${month.getFullYear()}`}
          prevHref={`${base}/week?v=month&m=${monthKey(new Date(month.getFullYear(), month.getMonth() - 1, 1))}`}
          nextHref={`${base}/week?v=month&m=${monthKey(new Date(month.getFullYear(), month.getMonth() + 1, 1))}`}
          anchor={month.getMonth() === now.getMonth() && month.getFullYear() === now.getFullYear() ? now : month}
        />
        <MonthView data={data} month={month} now={now} base={base} />
      </main>
    );
  }
  if (view === "year") {
    const y = Number(params.get("y")) || now.getFullYear();
    return (
      <main className="px-4 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <CalendarHeader
          base={base}
          view="year"
          label={String(y)}
          prevHref={`${base}/week?v=year&y=${y - 1}`}
          nextHref={`${base}/week?v=year&y=${y + 1}`}
          anchor={y === now.getFullYear() ? now : new Date(y, 0, 1)}
        />
        <YearView data={data} year={y} now={now} base={base} />
      </main>
    );
  }

  const weekEvents = occurrences(data.events ?? [], days[0], dateKey(addDays(start, 7)));
  const prevW = dateKey(addDays(start, -7));
  const nextW = dateKey(addDays(start, 7));

  return (
    <main className="px-4 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <CalendarHeader
        base={base}
        view="week"
        label={weekLabel(start)}
        prevHref={`${base}/week?w=${prevW}`}
        nextHref={`${base}/week?w=${nextW}`}
        anchor={start}
      />

      <div className="card overflow-hidden p-2">
        <div className="grid grid-cols-[3rem_repeat(7,1fr)]">
          <div />
          {days.map((d, i) => {
            const isToday = d === today;
            return (
              <Link key={d} href={`${base}?d=${d}`} className="flex flex-col items-center py-2">
                <span className={`text-xs ${isToday ? "font-bold text-accent" : "text-muted"}`}>{DAY_SHORT[i]}</span>
                <span
                  className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${
                    isToday ? "bg-accent text-white" : ""
                  }`}
                >
                  {parseDateKey(d).getDate()}
                </span>
                <span className="mt-1 flex h-1.5 gap-0.5">
                  {weekEvents
                    .filter((e) => e.date === d)
                    .slice(0, 3)
                    .map((e) => (
                      <span key={`${e.id}_${e.date}`} className="h-1.5 w-1.5 rounded-full" style={{ background: EVENT_KINDS[e.kind].hex }} />
                    ))}
                </span>
              </Link>
            );
          })}
          {times.length === 0 && (
            <p className="col-span-8 py-10 text-center text-muted">אין תרופות בשבוע הזה</p>
          )}
          {times.map((t) => (
            <Row key={t} time={t} days={days} cells={cells} base={base} today={today} />
          ))}
        </div>
      </div>

      {weekEvents.length > 0 && (
        <section className="mt-5 space-y-2.5">
          {weekEvents.map((ev) => (
            <EventCard key={`${ev.id}_${ev.date}`} ev={ev} showDate />
          ))}
        </section>
      )}

      {meds.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {meds.map((m) => (
            <MedNote key={m.id} med={m} editHref={`${base}/add?edit=${m.id}&week=${dateKey(start)}`} />
          ))}
        </div>
      )}
      <Link href={`${base}/plan?week=${dateKey(start)}`} className="btn btn-primary mt-6 h-13 w-full text-[17px]">
        עריכת התוכנית לשבוע הזה
      </Link>
      <Link href={`${base}/history?w=${dateKey(start)}`} className="btn btn-quiet mt-3 h-12 w-full">
        <History size={18} /> מה ניתן בפועל
      </Link>
    </main>
  );
}

function Row({
  time,
  days,
  cells,
  base,
  today,
}: {
  time: string;
  days: string[];
  cells: Map<string, DoseInstance[]>;
  base: string;
  today: string;
}) {
  return (
    <>
      <div className="flex items-start justify-center border-t border-line/70 pt-2.5 text-[13px] font-semibold tabular-nums text-muted">
        {time}
      </div>
      {days.map((d) => {
        const list = cells.get(`${d}|${time}`) ?? [];
        return (
          <Link
            key={d}
            href={`${base}?d=${d}`}
            className={`flex min-h-12 flex-col items-center gap-1 border-t border-line/70 py-2 ${d === today ? "bg-accent/5" : ""}`}
          >
            {list.map((dose) => (
              <Dot key={dose.key} dose={dose} />
            ))}
          </Link>
        );
      })}
    </>
  );
}

function Dot({ dose }: { dose: DoseInstance }) {
  const c = colorOf(dose.med.color);
  const Icon = iconOf(dose.med.icon);
  const given = dose.state === "given";
  const problem = dose.state === "missed" || dose.state === "vomited" || dose.state === "refused";
  return (
    <span
      title={`${dose.med.name} · ${dose.item.dose}`}
      className="relative flex h-7 w-7 items-center justify-center rounded-[30%]"
      style={{
        background: given ? c.hex : problem ? "#efe6ee" : c.soft,
        outline: dose.state === "late" ? "2px solid #f0a04b" : undefined,
      }}
    >
      {given ? (
        <Check size={16} color="white" strokeWidth={3} />
      ) : (
        <Icon size={15} color={problem ? "#8e8e93" : c.hex} strokeWidth={2.4} />
      )}
    </span>
  );
}

/** A med in the legend, with a "?" that opens its note (and the food condition) right there. */
function MedNote({ med, editHref }: { med: Medication; editHref: string }) {
  const [open, setOpen] = useState(false);
  const cond = CONDITIONS[med.condition];
  const hasInfo = Boolean(med.note || cond.Icon);
  return (
    <div className={`rounded-2xl bg-paper px-3 py-2 ${open ? "col-span-2" : ""}`}>
      <div className="flex items-center gap-2">
        <MedBadge med={med} size={28} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{med.name}</span>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`הערה על ${med.name}`}
          className={`-me-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            open ? "bg-accent text-white" : hasInfo ? "text-accent" : "text-muted/60"
          }`}
        >
          <CircleHelp size={20} />
        </button>
      </div>
      {open && (
        <div className="mt-2 rounded-xl bg-canvas p-3 text-[15px] leading-snug">
          {cond.Icon && (
            <div className="mb-1 flex items-center gap-2 font-medium">
              <cond.Icon size={17} /> {cond.label}
            </div>
          )}
          {med.note ? (
            <p className="whitespace-pre-line">{med.note}</p>
          ) : (
            <p className="text-muted">
              אין הערה לתרופה הזו.{" "}
              <Link href={editHref} className="font-medium text-accent">
                להוספת הערה
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
