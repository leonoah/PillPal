"use client";

import { Copy, Palette, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ROUTES, CONDITIONS } from "@/components/icons";
import { ItemSheet } from "@/components/ItemSheet";
import { Loading } from "@/components/Loading";
import { MedBadge } from "@/components/MedBadge";
import { Sheet } from "@/components/Sheet";
import {
  addDays, DAY_SHORT, dateKey, effectiveFrom, itemsForWeek, parseDateKey, weekLabel, weekStart,
  weeksWithPlans,
} from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { PlanItem } from "@/lib/types";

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

  const weekItems = useMemo(() => (data ? itemsForWeek(data.items, start) : []), [data, startKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const pastWeeks = useMemo(() => (data ? weeksWithPlans(data.items, start) : []), [data, startKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <Loading />;

  const byMed = new Map<string, PlanItem[]>();
  for (const it of weekItems) {
    if (!byMed.has(it.medId)) byMed.set(it.medId, []);
    byMed.get(it.medId)!.push(it);
  }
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

  return (
    <main className="px-5 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <header className="mb-5">
        <p className="text-[15px] font-semibold text-muted">{weekLabel(start)}</p>
        <h1 className="text-[34px] font-extrabold tracking-tight">תכנון השבוע</h1>
        <div className="mt-4 flex gap-2">
          {weekChoices.map(({ label, d }) => {
            const on = dateKey(d) === startKey;
            return (
              <button
                key={label}
                onClick={() => setParam("week", dateKey(d))}
                className={`btn h-10 px-5 ${on ? "bg-ink text-white" : "btn-quiet"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </header>

      {isPast && (
        <p className="mb-4 rounded-2xl bg-[#fff0db] p-3 text-[15px]">השבוע הזה כבר עבר, אפשר רק לצפות בו.</p>
      )}

      {!isPast && (
        <button
          onClick={() => setCopyOpen(true)}
          className="card mb-5 flex w-full items-center gap-3 p-4 text-start"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e0eeff] text-accent">
            <Copy size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-semibold">התחלה מהעתקה של שבוע</span>
            <span className="block text-sm text-muted">שבוע קודם, שבוע מסוים, או מאפס</span>
          </span>
        </button>
      )}

      <div className="space-y-3">
        {[...byMed.entries()].map(([medId, items]) => {
          const med = medsById.get(medId);
          if (!med) return null;
          const R = ROUTES[med.route];
          const cond = CONDITIONS[med.condition];
          return (
            <section key={medId} className="card p-4">
              <div className="mb-3 flex items-center gap-3">
                <MedBadge med={med} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-bold">{med.name}</div>
                  <div className="flex items-center gap-1.5 text-sm text-muted">
                    <R.Icon size={14} /> {R.label}
                    {cond.Icon && (
                      <>
                        {" · "}
                        <cond.Icon size={14} /> {cond.label}
                      </>
                    )}
                  </div>
                </div>
                <Link href={`${base}/add?edit=${med.id}&week=${startKey}`} className="btn btn-quiet h-9 w-9" aria-label="צבע וסמל">
                  <Palette size={17} />
                </Link>
              </div>
              <ul className="divide-y divide-line/70">
                {items.map((it) => (
                  <li key={it.id}>
                    <button
                      disabled={isPast}
                      onClick={() => setParam("item", it.id)}
                      className="flex w-full items-center gap-3 py-2.5 text-start"
                    >
                      <span className="w-14 text-[17px] font-bold tabular-nums">{it.time}</span>
                      <span className="flex-1 text-[16px]">{it.dose}</span>
                      <span className="text-sm text-muted">
                        {it.days.length === 7 ? "כל יום" : it.days.map((d) => DAY_SHORT[d]).join(" ")}
                      </span>
                      {!isPast && <Pencil size={15} className="text-muted" />}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {byMed.size === 0 && (
        <div className="card mb-3 p-8 text-center text-muted">
          עוד אין תרופות בשבוע הזה.
          <br />
          מעתיקים שבוע קודם או מוסיפים תרופה.
        </div>
      )}

      {!isPast && (
        <Link href={`${base}/add?week=${startKey}`} className="btn btn-primary mt-5 h-14 w-full text-lg">
          <Plus size={22} /> הוספת תרופה
        </Link>
      )}
      {byMed.size > 0 && (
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
            className="w-full rounded-2xl px-4 py-3.5 text-[17px] font-semibold text-[#d70015]"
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
