"use client";

import { Copy, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { EventCard, EventSheet, occurrences } from "@/components/Events";
import { ItemSheet } from "@/components/ItemSheet";
import { Loading } from "@/components/Loading";
import { QuickPlanner } from "@/components/QuickPlanner";
import { Sheet } from "@/components/Sheet";
import {
  addDays, dateKey, effectiveFrom, itemsForWeek, parseDateKey, weekLabel, weekStart,
  weeksWithPlans,
} from "@/lib/schedule";
import { useStore } from "@/lib/store";

export default function PlanPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Plan />
    </Suspense>
  );
}

function Plan() {
  const { data, now, householdKey, copyWeek } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const thisWeek = weekStart(now);
  const start = params.get("week") ? weekStart(parseDateKey(params.get("week")!)) : thisWeek;
  const startKey = dateKey(start);
  const base = `/h/${householdKey}`;
  const [copyOpen, setCopyOpen] = useState(false);
  const itemId = params.get("item");
  const [eventOpen, setEventOpen] = useState<string | null>(null); // event id, or "new"
  const [eventDay, setEventDay] = useState<string | undefined>(undefined);

  // In a current or future week, show only what is still planned (stopped doses disappear).
  const weekItems = useMemo(() => {
    if (!data) return [];
    const all = itemsForWeek(data.items, start);
    if (addDays(start, 7).getTime() <= now.getTime()) return all;
    const nowIso = new Date().toISOString();
    return all.filter((it) => !it.end || it.end > nowIso);
  }, [data, startKey, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const pastWeeks = useMemo(() => (data ? weeksWithPlans(data.items, start) : []), [data, startKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <Loading />;

  const medsById = new Map(data.meds.map((m) => [m.id, m]));
  const openItem = itemId ? data.items.find((i) => i.id === itemId) ?? null : null;
  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`${base}/plan?${p.toString()}`, { scroll: false });
  };
  const weekChoices = [
    { label: "השבוע", d: thisWeek },
    { label: "שבוע הבא", d: addDays(thisWeek, 7) },
  ];
  const isPast = addDays(start, 7).getTime() <= now.getTime();
  const endKey = dateKey(addDays(start, 7));
  const weekEvents = occurrences(data.events ?? [], startKey, endKey);
  const todayKey = dateKey(now);
  const defaultEventDate = todayKey >= startKey && todayKey < endKey ? todayKey : startKey;

  return (
    <main className="px-5 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <header className="mb-5">
        <p className="text-[15px] font-semibold text-muted">{weekLabel(start)}</p>
        <h1 className="text-[34px] font-bold">תכנון השבוע</h1>
        <div className="mt-4 flex gap-2">
          {weekChoices.map(({ label, d }) => {
            const on = dateKey(d) === startKey;
            return (
              <button
                key={label}
                onClick={() => setParam("week", dateKey(d))}
                className={`btn h-10 px-5 ${on ? "bg-accent text-white" : "btn-quiet"}`}
              >
                {label}
              </button>
            );
          })}
          {(() => {
            const other = !weekChoices.some(({ d }) => dateKey(d) === startKey);
            return (
              <label className={`btn relative h-10 px-5 ${other ? "bg-accent text-white" : "btn-quiet"}`}>
                {other ? weekLabel(start) : "שבוע אחר…"}
                <input
                  type="date"
                  aria-label="בחירת שבוע"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={startKey}
                  onChange={(e) => e.target.value && setParam("week", dateKey(weekStart(parseDateKey(e.target.value))))}
                />
              </label>
            );
          })()}
        </div>
      </header>

      {isPast && (
        <p className="mb-4 rounded-2xl bg-[#fdebd9] p-3 text-[15px]">השבוע הזה כבר עבר, אפשר רק לצפות בו.</p>
      )}

      {!isPast && (
        <button
          onClick={() => setCopyOpen(true)}
          className="card mb-5 flex w-full items-center gap-3 p-4 text-start"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ece8fb] text-accent">
            <Copy size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-semibold">התחלה מהעתקה של שבוע</span>
            <span className="block text-sm text-muted">שבוע קודם, שבוע מסוים, או מאפס</span>
          </span>
        </button>
      )}

      <QuickPlanner
        weekItems={weekItems}
        from={effectiveFrom(start, now)}
        readOnly={isPast}
        addHref={`${base}/add?cabinet=1&week=${startKey}`}
        editHref={(id) => `${base}/add?edit=${id}&week=${startKey}`}
        onOpenItem={(id) => setParam("item", id)}
      />

      {weekItems.length === 0 && (
        <p className="mt-3 text-center text-sm text-muted">
          {data.meds.length ? "גוררים תרופה מלמעלה לשעה שהאחות אומרת." : `מתחילים בהוספת התרופות של ${data.settings.childName}, בלי שעות.`}
        </p>
      )}

      <section className="mt-8">
        <h2 className="mb-3 px-1 text-[20px] font-bold">בדיקות, טיפולים וביקורות</h2>
        <div className="space-y-2.5">
          {weekEvents.map((ev) => (
            <EventCard
              key={`${ev.id}_${ev.date}`}
              ev={ev}
              showDate
              onClick={() => {
                setEventDay(ev.date);
                setEventOpen(ev.id);
              }}
            />
          ))}
          {weekEvents.length === 0 && (
            <p className="px-1 text-sm text-muted">אין בשבוע הזה. מוסיפים כאן בדיקה, טיפול או ביקורת שנקבעו.</p>
          )}
        </div>
        <button onClick={() => setEventOpen("new")} className="btn btn-quiet mt-3 h-12 w-full">
          <Plus size={22} /> בדיקה, טיפול או ביקורת
        </button>
      </section>

      {!isPast && (
        <Link href={`${base}/add?week=${startKey}`} className="btn btn-quiet mt-5 h-12 w-full">
          <Plus size={22} /> הוספה מפורטת (כמה שעות וימים)
        </Link>
      )}
      {weekItems.length > 0 && (
        <Link href={`${base}/week?w=${startKey}`} className="btn btn-quiet mt-3 h-12 w-full">
          סקירת השבוע בטבלה
        </Link>
      )}

      <ItemSheet
        item={openItem}
        med={openItem ? medsById.get(openItem.medId) : undefined}
        from={effectiveFrom(start, now)}
        onClose={() => setParam("item", null)}
      />

      <EventSheet
        open={eventOpen !== null}
        event={eventOpen && eventOpen !== "new" ? data.events.find((e) => e.id === eventOpen) ?? null : null}
        defaultDate={defaultEventDate}
        occurrenceDate={eventOpen !== "new" ? eventDay : undefined}
        onClose={() => setEventOpen(null)}
      />

      <Sheet open={copyOpen} onClose={() => setCopyOpen(false)} title="מאיזה שבוע להתחיל?">
        <p className="mb-4 text-[15px] text-muted">
          התוכנית של {weekLabel(start)} תוחלף בהעתקה.{" "}
          {start.getTime() < now.getTime() && "מנות שכבר עברו נשארות כמו שהן."}
        </p>
        <div className="space-y-2">
          {pastWeeks.map((w, i) => (
            <button
              key={dateKey(w)}
              className="flex w-full items-center justify-between rounded-2xl bg-canvas px-4 py-3.5 text-start"
              onClick={async () => {
                await copyWeek(w, start);
                setCopyOpen(false);
              }}
            >
              <span className="text-[17px] font-semibold">
                {i === 0 && dateKey(w) === dateKey(addDays(start, -7)) ? "השבוע הקודם" : `שבוע ${weekLabel(w)}`}
              </span>
              <span className="text-sm text-muted">{new Set(itemsForWeek(data.items, w).map((x) => x.medId)).size} תרופות</span>
            </button>
          ))}
          {pastWeeks.length === 0 && <p className="py-2 text-center text-muted">אין עדיין שבועות קודמים.</p>}
          <button
            className="w-full rounded-2xl px-4 py-3.5 text-[17px] font-semibold text-[#d9534f]"
            onClick={async () => {
              await copyWeek(null, start);
              setCopyOpen(false);
            }}
          >
            להתחיל מאפס
          </button>
        </div>
      </Sheet>
    </main>
  );
}
