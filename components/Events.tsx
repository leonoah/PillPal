"use client";

import { CalendarClock, FlaskConical, Repeat, HeartPulse, MapPin, Plus, Stethoscope, Trash2, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { addDays, DAY_NAMES, dateKey, formatShortDate, parseDateKey } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { CareEvent, EventKind } from "@/lib/types";

export const EVENT_KINDS: Record<EventKind, { label: string; Icon: LucideIcon; hex: string; soft: string; placeholder: string }> = {
  test: { label: "בדיקה", Icon: FlaskConical, hex: "#8e44c9", soft: "#f3e8fb", placeholder: "למשל: בדיקת דם" },
  treatment: { label: "טיפול", Icon: HeartPulse, hex: "#e0245e", soft: "#fde7ee", placeholder: "למשל: עירוי, הקרנה" },
  checkup: { label: "ביקורת", Icon: Stethoscope, hex: "#0e8fa3", soft: "#e0f4f7", placeholder: "למשל: ביקורת אצל ד״ר כהן" },
};

/**
 * Every occurrence in [from, to) (date keys), repeating series expanded.
 * Each occurrence is a copy of its event with `date` set to that day; `id` stays the series id.
 */
export function occurrences(events: CareEvent[], from: string, to: string): CareEvent[] {
  const out: CareEvent[] = [];
  for (const ev of events) {
    if (!ev.repeatWeeks) {
      if (ev.date >= from && ev.date < to) out.push(ev);
      continue;
    }
    const step = 7 * ev.repeatWeeks;
    const first = parseDateKey(ev.date);
    const startDiff = Math.round((parseDateKey(from).getTime() - first.getTime()) / 86_400_000);
    let n = Math.max(0, Math.ceil(startDiff / step));
    for (;;) {
      const d = dateKey(addDays(first, n * step));
      if (d >= to || (ev.repeatUntil && d > ev.repeatUntil)) break;
      out.push({ ...ev, date: d });
      n++;
    }
  }
  return sortEvents(out);
}

export function sortEvents(list: CareEvent[]): CareEvent[] {
  return [...list].sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
}

export function EventBadge({ kind, size = 44 }: { kind: EventKind; size?: number }) {
  const k = EVENT_KINDS[kind];
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[30%]"
      style={{ width: size, height: size, background: k.soft, color: k.hex }}
    >
      <k.Icon size={size * 0.5} strokeWidth={2.2} />
    </span>
  );
}

/** One appointment as a card. `showDate` for lists that span several days. */
export function EventCard({ ev, showDate, onClick }: { ev: CareEvent; showDate?: boolean; onClick?: () => void }) {
  const k = EVENT_KINDS[ev.kind];
  const when = [showDate ? `${DAY_NAMES[parseDateKey(ev.date).getDay()]} ${formatShortDate(parseDateKey(ev.date))}` : null, ev.time || (showDate ? null : "כל היום")]
    .filter(Boolean)
    .join(" · ");
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="card flex w-full items-center gap-3.5 p-3.5 text-start active:scale-[0.98] disabled:active:scale-100"
    >
      <EventBadge kind={ev.kind} size={48} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold" style={{ color: k.hex }}>
          {k.label}
        </div>
        <div className="truncate text-[17px] font-semibold leading-tight">{ev.title || k.label}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] text-muted">
          {when && (
            <span className="inline-flex items-center gap-1">
              <CalendarClock size={15} /> {when}
            </span>
          )}
          {ev.repeatWeeks && (
            <span className="inline-flex items-center gap-1">
              <Repeat size={15} /> {ev.repeatWeeks === 1 ? "כל שבוע" : "כל שבועיים"}
            </span>
          )}
          {ev.place && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={15} /> {ev.place}
            </span>
          )}
        </div>
        {ev.note && <p className="mt-1 whitespace-pre-line text-[14px] text-muted">{ev.note}</p>}
      </div>
    </button>
  );
}

type Draft = Omit<CareEvent, "id" | "createdAt"> & { id?: string; createdAt?: string };

/** Add or edit a planned test / treatment / follow-up. */
export function EventSheet({
  open,
  event,
  defaultDate,
  occurrenceDate,
  onClose,
}: {
  open: boolean;
  /** The series (as stored), not an occurrence copy. */
  event: CareEvent | null;
  defaultDate: string;
  /** The day it was opened from, for "stop from this day on". */
  occurrenceDate?: string;
  onClose: () => void;
}) {
  const { saveEvent, deleteEvent } = useStore();
  const [d, setD] = useState<Draft>({ kind: "test", title: "", date: defaultDate, time: "" });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setD(event ? { ...event } : { kind: "test", title: "", date: defaultDate, time: "" });
    setConfirm(false);
  }, [open, event, defaultDate]);

  const k = EVENT_KINDS[d.kind];
  const field = "w-full rounded-xl bg-canvas px-3.5 py-3 text-[17px] outline-none focus:ring-2 focus:ring-accent";

  return (
    <Sheet open={open} onClose={onClose} title={event ? `עריכת ${k.label}` : "בדיקה, טיפול או ביקורת"}>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {(Object.keys(EVENT_KINDS) as EventKind[]).map((kind) => {
          const v = EVENT_KINDS[kind];
          const on = d.kind === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setD({ ...d, kind })}
              className="flex flex-col items-center gap-1.5 rounded-2xl py-3 text-[15px] font-semibold"
              style={{ background: on ? v.hex : v.soft, color: on ? "white" : v.hex }}
            >
              <v.Icon size={24} />
              {v.label}
            </button>
          );
        })}
      </div>
      <label className="mb-3 block">
        <span className="mb-1 block text-sm font-semibold text-muted">מה</span>
        <input className={field} value={d.title} placeholder={k.placeholder} onChange={(e) => setD({ ...d, title: e.target.value })} />
      </label>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">יום</span>
          <input type="date" className={field} value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">שעה (לא חובה)</span>
          <input type="time" className={field} value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} />
        </label>
      </div>
      <div className="mb-3">
        <span className="mb-1 block text-sm font-semibold text-muted">חוזר</span>
        <div className="grid grid-cols-3 gap-2">
          {([
            [undefined, "פעם אחת"],
            [1, "כל שבוע"],
            [2, "כל שבועיים"],
          ] as const).map(([w, label]) => {
            const on = (d.repeatWeeks ?? undefined) === w;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setD({ ...d, repeatWeeks: w, repeatUntil: w ? d.repeatUntil : undefined })}
                className={`h-11 rounded-xl text-[15px] font-semibold ${on ? "bg-ink text-white" : "bg-canvas"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {d.repeatWeeks && (
          <label className="mt-2 block">
            <span className="mb-1 block text-sm text-muted">עד תאריך (לא חובה, אחרת בלי סוף)</span>
            <input
              type="date"
              className={field}
              min={d.date}
              value={d.repeatUntil ?? ""}
              onChange={(e) => setD({ ...d, repeatUntil: e.target.value || undefined })}
            />
          </label>
        )}
      </div>
      <label className="mb-3 block">
        <span className="mb-1 block text-sm font-semibold text-muted">איפה (לא חובה)</span>
        <input className={field} value={d.place ?? ""} placeholder="למשל: שניידר, מכון דימות" onChange={(e) => setD({ ...d, place: e.target.value || undefined })} />
      </label>
      <label className="mb-5 block">
        <span className="mb-1 block text-sm font-semibold text-muted">הערה (לא חובה)</span>
        <textarea
          rows={2}
          className={field}
          value={d.note ?? ""}
          placeholder="למשל: לבוא בצום, להביא הפניה"
          onChange={(e) => setD({ ...d, note: e.target.value || undefined })}
        />
      </label>
      <button
        className="btn btn-primary h-13 w-full text-[17px]"
        disabled={busy || !d.date}
        onClick={async () => {
          setBusy(true);
          await saveEvent({ ...d, title: d.title.trim() });
          setBusy(false);
          onClose();
        }}
      >
        {event ? "שמירה" : <><Plus size={20} /> הוספה ליומן</>}
      </button>
      {event &&
        (confirm ? (
          <div className="mt-3 flex gap-2">
            <button
              className="btn h-11 flex-1 bg-[#d9534f] text-white"
              onClick={async () => {
                await deleteEvent(event.id);
                onClose();
              }}
            >
              <Trash2 size={16} /> למחוק
            </button>
            <button className="btn btn-quiet h-11 flex-1" onClick={() => setConfirm(false)}>
              להשאיר
            </button>
          </div>
        ) : (
          <>
            {event.repeatWeeks && occurrenceDate && occurrenceDate > event.date && (
              <button
                className="btn btn-quiet mt-3 h-11 w-full"
                onClick={async () => {
                  await saveEvent({ ...event, repeatUntil: dateKey(addDays(parseDateKey(occurrenceDate), -1)) });
                  onClose();
                }}
              >
                להפסיק את החזרה מ־{formatShortDate(parseDateKey(occurrenceDate))} והלאה
              </button>
            )}
            <button className="btn mt-3 h-11 w-full text-[#d9534f]" onClick={() => setConfirm(true)}>
              <Trash2 size={16} /> {event.repeatWeeks ? "מחיקת כל המופעים" : "מחיקה מהיומן"}
            </button>
          </>
        ))}
    </Sheet>
  );
}
