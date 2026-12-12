"use client";

import { Check, ChevronLeft, ChevronRight, Frown, Hand, Minus, Printer } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { Loading } from "@/components/Loading";
import { MedBadge } from "@/components/MedBadge";
import {
  addDays, DAY_NAMES, dateKey, dosesForDate, formatShortDate, formatTime, parseDateKey, weekLabel,
  weekStart, type DoseInstance,
} from "@/lib/schedule";
import { useStore } from "@/lib/store";

export default function HistoryPage() {
  return (
    <Suspense fallback={<Loading />}>
      <History />
    </Suspense>
  );
}

function History() {
  const { data, now, householdKey } = useStore();
  const params = useSearchParams();
  const start = weekStart(params.get("w") ? parseDateKey(params.get("w")!) : now);
  const base = `/h/${householdKey}`;
  const today = dateKey(now);

  const days = useMemo(() => {
    if (!data) return [];
    return Array.from({ length: 7 }, (_, i) => dateKey(addDays(start, i)))
      .filter((d) => d <= today)
      .reverse()
      .map((d) => ({ date: d, doses: dosesForDate(data, d, now) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, now, start.getTime(), today]);

  if (!data) return <Loading />;

  const all = days.flatMap((d) => d.doses).filter((d) => d.state !== "upcoming" && d.state !== "due");
  const count = (s: string) => all.filter((d) => d.state === s).length;
  const prevW = dateKey(addDays(start, -7));
  const nextW = dateKey(addDays(start, 7));
  const isCurrent = dateKey(start) === dateKey(weekStart(now));

  return (
    <main className="px-5 pt-[max(env(safe-area-inset-top),1.25rem)] print:px-0 print:pt-0">
      <header className="mb-5 flex items-end justify-between">
        <div>
          <p className="text-[15px] font-semibold text-muted">{weekLabel(start)}</p>
          <h1 className="text-[34px] font-extrabold tracking-tight">
            היסטוריה<span className="hidden print:inline"> · {data.settings.childName}</span>
          </h1>
        </div>
        <div className="flex gap-1 pb-2 print:hidden">
          <Link href={`${base}/history?w=${prevW}`} className="btn btn-quiet h-9 w-9" aria-label="שבוע קודם">
            <ChevronRight size={20} />
          </Link>
          {!isCurrent && (
            <Link href={`${base}/history?w=${nextW}`} className="btn btn-quiet h-9 w-9" aria-label="שבוע הבא">
              <ChevronLeft size={20} />
            </Link>
          )}
        </div>
      </header>

      <div className="mb-5 grid grid-cols-4 gap-2 text-center">
        <Stat label="ניתנו" value={count("given")} tone="text-[#248a3d]" />
        <Stat label="דולגו" value={count("missed")} tone="text-muted" />
        <Stat label="הקאה" value={count("vomited")} tone="text-[#c93400]" />
        <Stat label="סירוב" value={count("refused")} tone="text-[#c93400]" />
      </div>

      <button onClick={() => window.print()} className="btn btn-quiet mb-6 h-11 w-full print:hidden">
        <Printer size={18} /> הדפסה / שמירה כ־PDF
      </button>

      {days.length === 0 && <p className="card p-8 text-center text-muted">השבוע הזה עוד לא התחיל.</p>}

      <div className="space-y-4">
        {days.map(({ date, doses }) => (
          <section key={date} className="card break-inside-avoid p-4 print:shadow-none print:ring-1 print:ring-line">
            <h2 className="mb-2 text-lg font-bold">
              יום {DAY_NAMES[parseDateKey(date).getDay()]}{" "}
              <span className="font-normal text-muted">{formatShortDate(parseDateKey(date))}</span>
            </h2>
            {doses.length === 0 ? (
              <p className="text-muted">לא היו תרופות</p>
            ) : (
              <ul className="divide-y divide-line/70">
                {doses.map((d) => (
                  <Row key={d.key} dose={d} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="card py-3 print:shadow-none print:ring-1 print:ring-line">
      <div className={`text-2xl font-extrabold ${tone}`}>{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

function Row({ dose }: { dose: DoseInstance }) {
  const info = describe(dose);
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="w-12 text-[15px] font-bold tabular-nums">{dose.time}</span>
      <MedBadge med={dose.med} size={30} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{dose.med.name}</div>
        <div className="text-[13px] text-muted">{dose.item.dose}</div>
      </div>
      <span className={`flex items-center gap-1 text-[13px] font-medium ${info.tone}`}>
        <info.Icon size={15} strokeWidth={2.6} /> {info.text}
      </span>
    </li>
  );
}

function describe(d: DoseInstance) {
  const at = d.log ? formatTime(new Date(d.log.at)) : "";
  switch (d.state) {
    case "given":
      return { Icon: Check, text: `${at} · ${d.log!.by}`, tone: "text-[#248a3d]" };
    case "vomited":
      return { Icon: Frown, text: `הקיאה · ${d.log!.by}`, tone: "text-[#c93400]" };
    case "refused":
      return { Icon: Hand, text: `סירבה · ${d.log!.by}`, tone: "text-[#c93400]" };
    case "missed":
      return { Icon: Minus, text: "דולג", tone: "text-muted" };
    case "late":
      return { Icon: Minus, text: "באיחור", tone: "text-late" };
    default:
      return { Icon: Minus, text: "עוד לא", tone: "text-muted" };
  }
}
