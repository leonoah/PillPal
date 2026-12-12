"use client";

import { Ban, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { MedBadge } from "./MedBadge";
import { Sheet } from "./Sheet";
import { DAY_SHORT, repeatLabel } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { Medication, PlanItem } from "@/lib/types";

const DOSE_CHIPS = ["1 כדור", "½ כדור", "2.5 מ״ל", "5 מ״ל", "10 מ״ל"];

/** Change a dose, time or days from now on, or stop it. Past doses are kept as they were. */
export function ItemSheet({
  item,
  med,
  from,
  onClose,
}: {
  item: PlanItem | null;
  med: Medication | undefined;
  from: Date;
  onClose: () => void;
}) {
  const { changeItem, stopItem } = useStore();
  const [dose, setDose] = useState("");
  const [time, setTime] = useState("");
  const [days, setDays] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (item) {
      setDose(item.dose);
      setTime(item.time);
      setDays(item.days);
    }
  }, [item]);

  if (!item || !med) return null;
  const changed = dose !== item.dose || time !== item.time || days.join() !== item.days.join();
  const fromNow = from.getTime() <= Date.now();

  const save = async () => {
    setBusy(true);
    await changeItem(item, { dose: dose.trim(), time, days: [...days].sort((a, b) => a - b) }, from);
    setBusy(false);
    onClose();
  };
  const stop = async () => {
    setBusy(true);
    await stopItem(item, from);
    setBusy(false);
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          <MedBadge med={med} size={40} />
          <span>{med.name}</span>
        </div>
      }
    >
      <label className="mb-1 block text-sm font-semibold text-muted">כמות</label>
      <input
        value={dose}
        onChange={(e) => setDose(e.target.value)}
        className="mb-2 h-12 w-full rounded-2xl bg-canvas px-4 text-[17px] outline-none"
      />
      <div className="mb-5 flex flex-wrap gap-1.5">
        {DOSE_CHIPS.map((d) => (
          <button
            key={d}
            onClick={() => setDose(d)}
            className={`h-8 rounded-full px-3 text-sm ${dose === d ? "bg-ink text-white" : "bg-canvas"}`}
          >
            {d}
          </button>
        ))}
      </div>
      <label className="mb-1 block text-sm font-semibold text-muted">שעה</label>
      <input
        type="time"
        value={time}
        onChange={(e) => setTime(e.target.value)}
        className="mb-5 h-12 w-full rounded-2xl bg-canvas px-4 text-[17px] outline-none"
      />
      <label className="mb-2 block text-sm font-semibold text-muted">ימים</label>
      {item.monthDays?.length ? (
        <p className="mb-6 rounded-2xl bg-canvas px-4 py-3 text-[15px]">
          חוזר {repeatLabel(item)}
          {item.end ? ` · עד ${new Date(new Date(item.end).getTime() - 1).toLocaleDateString("he-IL")}` : ""}
        </p>
      ) : (
      <div className="mb-6 flex justify-between">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => {
          const on = days.includes(d);
          return (
            <button
              key={d}
              onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
              className={`h-11 w-11 rounded-full text-[15px] font-semibold ${on ? "bg-ink text-white" : "bg-canvas text-muted"}`}
            >
              {DAY_SHORT[d]}
            </button>
          );
        })}
      </div>
      )}
      <p className="mb-3 text-center text-sm text-muted">
        {fromNow ? "השינוי חל מעכשיו. מנות שכבר עברו לא משתנות." : "השינוי חל מתחילת השבוע הזה."}
      </p>
      <button
        className="btn btn-primary h-14 w-full text-lg disabled:opacity-40"
        disabled={!changed || !dose.trim() || !time || !days.length || busy}
        onClick={save}
      >
        <Check size={20} /> שמירה
      </button>
      <button className="btn mt-2 h-12 w-full text-[#d70015]" disabled={busy} onClick={stop}>
        <Ban size={18} /> מחיקת המנה של {item.time}
      </button>
    </Sheet>
  );
}
