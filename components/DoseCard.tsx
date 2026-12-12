"use client";

import { Check, CircleHelp, Clock } from "lucide-react";
import { useState } from "react";
import { CONDITIONS, ROUTES } from "./icons";
import { MedBadge } from "./MedBadge";
import { formatTime, type DoseInstance } from "@/lib/schedule";

export function stateText(d: DoseInstance): { text: string; tone: string } | null {
  switch (d.state) {
    case "given":
      return { text: `ניתן ${formatTime(new Date(d.log!.at))} · ${d.log!.by}`, tone: "text-[#248a3d]" };
    case "vomited":
      return { text: `הקיאה · ${d.log!.by}`, tone: "text-[#c93400]" };
    case "refused":
      return { text: `סירבה · ${d.log!.by}`, tone: "text-[#c93400]" };
    case "due":
      return { text: "עכשיו", tone: "text-accent" };
    case "late": {
      const h = Math.floor((d.minutesLeft ?? 0) / 60);
      const m = String((d.minutesLeft ?? 0) % 60).padStart(2, "0");
      return { text: `באיחור · נשארו ${h}:${m} לתת`, tone: "text-[#c93400]" };
    }
    case "missed":
      return { text: "דולג", tone: "text-muted" };
    default:
      return null;
  }
}

export function DoseCard({ dose, onClick }: { dose: DoseInstance; onClick: () => void }) {
  const route = ROUTES[dose.med.route];
  const cond = CONDITIONS[dose.med.condition];
  const s = stateText(dose);
  const done = dose.state === "given";
  const ring =
    dose.state === "due"
      ? "ring-2 ring-accent"
      : dose.state === "late"
        ? "ring-2 ring-late"
        : "";
  const [noteOpen, setNoteOpen] = useState(false);
  return (
    <div
      className={`card w-full p-3.5 transition ${ring} ${done || dose.state === "missed" ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3.5 text-start active:scale-[0.98]">
          <MedBadge med={dose.med} size={52} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[17px] font-semibold leading-tight">{dose.med.name}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] text-muted">
              <span className="font-medium text-ink">{dose.item.dose}</span>
              <span className="inline-flex items-center gap-1">
                <route.Icon size={15} />
                {route.label}
              </span>
              {cond.Icon && (
                <span className="inline-flex items-center gap-1">
                  <cond.Icon size={15} />
                  {cond.label}
                </span>
              )}
            </div>
            {s && <div className={`mt-1 text-[13px] font-medium ${s.tone}`}>{s.text}</div>}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setNoteOpen((o) => !o)}
          aria-expanded={noteOpen}
          aria-label={`הערה על ${dose.med.name}`}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
            noteOpen ? "bg-accent text-white" : dose.med.note ? "text-accent" : "text-muted/60"
          }`}
        >
          <CircleHelp size={21} />
        </button>
        <button onClick={onClick} aria-label="סימון" className="shrink-0">
          <StatusDot dose={dose} />
        </button>
      </div>
      {noteOpen && (
        <div className="mt-3 rounded-xl bg-canvas p-3 text-[15px] leading-snug">
          {dose.med.note ? (
            <p className="whitespace-pre-line">{dose.med.note}</p>
          ) : (
            <p className="text-muted">אין הערה לתרופה הזו. אפשר להוסיף בתכנון › שם ומראה.</p>
          )}
        </div>
      )}
    </div>
  );
}

function StatusDot({ dose }: { dose: DoseInstance }) {
  if (dose.state === "given")
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ok text-white">
        <Check size={22} strokeWidth={3} />
      </span>
    );
  if (dose.state === "late")
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff0db] text-late">
        <Clock size={20} strokeWidth={2.4} />
      </span>
    );
  return <span className="block h-10 w-10 shrink-0 rounded-full border-2 border-line" />;
}
