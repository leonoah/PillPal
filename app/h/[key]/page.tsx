"use client";

import { ChevronLeft, ChevronRight, Smile } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { DoseCard } from "@/components/DoseCard";
import { EventCard, EventSheet, occurrences } from "@/components/Events";
import { DoseSheet } from "@/components/DoseSheet";
import { Loading } from "@/components/Loading";
import {
  addDays, dateKey, dosesForDate, formatLongDate, groupByTime, parseDateKey, partOfDay,
} from "@/lib/schedule";
import { useStore } from "@/lib/store";

export default function TodayPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Today />
    </Suspense>
  );
}

function Today() {
  const { data, now, householdKey } = useStore();
  const params = useSearchParams();
  const today = dateKey(now);
  const date = params.get("d") ?? today;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [openEvent, setOpenEvent] = useState<string | null>(null);

  const doses = useMemo(() => (data ? dosesForDate(data, date, now) : []), [data, date, now]);
  if (!data) return <Loading />;

  const base = `/h/${householdKey}`;
  const given = doses.filter((d) => d.state === "given").length;
  const day = parseDateKey(date);
  const isToday = date === today;
  const open = doses.find((d) => d.key === openKey) ?? null;
  const dayEvents = occurrences(data.events ?? [], date, dateKey(addDays(day, 1)));
  const prev = dateKey(addDays(day, -1));
  const next = dateKey(addDays(day, 1));

  return (
    <main className="px-5 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <header className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Link href={`${base}?d=${prev}`} className="btn btn-quiet h-9 w-9" aria-label="יום קודם">
              <ChevronRight size={20} />
            </Link>
            <Link href={`${base}?d=${next}`} className="btn btn-quiet h-9 w-9" aria-label="יום הבא">
              <ChevronLeft size={20} />
            </Link>
            {!isToday && (
              <Link href={base} className="btn btn-quiet h-9 px-4 text-sm">
                היום
              </Link>
            )}
          </div>
          <Link href={`${base}/amit`} className="btn h-10 bg-sun px-4 text-[15px] text-ink shadow-[0_6px_16px_-8px_rgb(200_150_40/0.8)]">
            <Smile size={20} /> מצב {data.settings.childName}
          </Link>
        </div>
        <p className="mt-6 text-[16px] font-medium text-accent">{isToday ? greeting(now) : "\u00a0"}</p>
        <h1 className="text-[38px] font-bold leading-[1.1]">{formatLongDate(day)}</h1>
        {doses.length > 0 && (
          <div className="mt-4">
            <div className="h-3 overflow-hidden rounded-full bg-paper shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-l from-mint to-ok transition-all duration-500"
                style={{ width: `${(given / doses.length) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-[15px] text-muted">
              {given === doses.length ? "כל התרופות ניתנו 🎉" : `${given} מתוך ${doses.length} ניתנו`}
            </p>
          </div>
        )}
      </header>

      {dayEvents.length > 0 && (
        <section className="mb-6 space-y-2.5">
          {dayEvents.map((ev) => (
            <EventCard key={`${ev.id}_${ev.date}`} ev={ev} onClick={() => setOpenEvent(ev.id)} />
          ))}
        </section>
      )}

      {doses.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-lg font-semibold">אין תרופות ביום הזה</p>
          {data.items.length === 0 && (
            <>
              <p className="mt-2 text-muted">מתחילים בתכנון השבוע עם האחות.</p>
              <Link href={`${base}/plan`} className="btn btn-primary mt-5 h-12 px-6">
                לתכנון השבוע
              </Link>
            </>
          )}
        </div>
      ) : (
        <ol className="relative space-y-6">
          {groupByTime(doses).map(({ time, doses }) => {
            const part = partOfDay(time);
            return (
              <li key={time} className="flex gap-3">
                <div className="flex w-14 shrink-0 flex-col items-center pt-2">
                  <span className="text-[18px] font-semibold tabular-nums">{time}</span>
                  <span className="text-xs text-muted">{part.label}</span>
                  <span className="mt-2 w-0.5 flex-1 rounded-full bg-line" />
                </div>
                <div className="flex-1 space-y-2.5">
                  {doses.map((d) => (
                    <DoseCard key={d.key} dose={d} onClick={() => setOpenKey(d.key)} />
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <DoseSheet dose={open} onClose={() => setOpenKey(null)} />
      <EventSheet
        open={openEvent !== null}
        event={data.events.find((e) => e.id === openEvent) ?? null}
        defaultDate={date}
        occurrenceDate={date}
        onClose={() => setOpenEvent(null)}
      />
    </main>
  );
}

function greeting(now: Date): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "בוקר טוב ☀️";
  if (h >= 12 && h < 17) return "צהריים טובים 🌤️";
  if (h >= 17 && h < 21) return "ערב טוב 🌅";
  return "לילה טוב 🌙";
}
