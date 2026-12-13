"use client";

import { Check, Frown, Hand, Undo2 } from "lucide-react";
import Link from "next/link";
import { CONDITIONS, ROUTES } from "./icons";
import { MedBadge } from "./MedBadge";
import { Sheet } from "./Sheet";
import { stateText } from "./DoseCard";
import { type DoseInstance } from "@/lib/schedule";
import { useDeviceName, useStore } from "@/lib/store";


export function DoseSheet({ dose, onClose }: { dose: DoseInstance | null; onClose: () => void }) {
  const { markDose, undoDose, householdKey, data } = useStore();
  const WHO = ["אמא", "אבא", data?.settings.childName || "הילד/ה"];
  const [me, setMe] = useDeviceName();
  const who = me || WHO[0];
  const options = me && !WHO.includes(me) ? [...WHO, me] : WHO;

  if (!dose) return null;
  const route = ROUTES[dose.med.route];
  const cond = CONDITIONS[dose.med.condition];
  const s = stateText(dose);

  const mark = async (status: "given" | "vomited" | "refused") => {
    await markDose(dose, status, who);
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <div className="flex items-center gap-3">
          <MedBadge med={dose.med} size={44} />
          <span>{dose.med.name}</span>
        </div>
      }
    >
      <div className="mb-5 grid grid-cols-3 gap-2 text-center">
        <Fact label="שעה" value={dose.time} />
        <Fact label="כמות" value={dose.item.dose} />
        <Fact label="דרך מתן" value={route.label} Icon={route.Icon} />
      </div>
      {(cond.Icon || dose.med.note) && (
        <div className="mb-5 rounded-2xl bg-canvas p-3 text-[15px]">
          {cond.Icon && (
            <div className="flex items-center gap-2 font-medium">
              <cond.Icon size={18} /> {cond.label}
            </div>
          )}
          {dose.med.note && <div className="mt-1 text-muted">{dose.med.note}</div>}
        </div>
      )}

      {dose.log ? (
        <div className="space-y-3">
          {s && <div className={`text-center text-lg font-semibold ${s.tone}`}>{s.text}</div>}
          <button className="btn btn-quiet h-12 w-full" onClick={() => undoDose(dose).then(onClose)}>
            <Undo2 size={18} /> ביטול הסימון
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {s && <div className={`text-center font-semibold ${s.tone}`}>{s.text}</div>}
          <div>
            <div className="mb-2 text-sm text-muted">מי נותן?</div>
            <div className="flex flex-wrap gap-2">
              {options.map((n) => (
                <button
                  key={n}
                  onClick={() => setMe(n)}
                  className={`btn h-10 px-5 ${n === who ? "bg-ink text-white" : "btn-quiet"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button className="btn h-16 w-full bg-ok text-xl text-white" onClick={() => mark("given")}>
            <Check size={26} strokeWidth={3} /> ניתן
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn btn-quiet h-12" onClick={() => mark("vomited")}>
              <Frown size={18} /> הקיאה
            </button>
            <button className="btn btn-quiet h-12" onClick={() => mark("refused")}>
              <Hand size={18} /> סירבה
            </button>
          </div>
        </div>
      )}
      <Link
        href={`/h/${householdKey}/plan?item=${dose.item.id}`}
        className="mt-4 block py-3 text-center text-[15px] font-medium text-accent"
      >
        שינוי מינון או שעה מעכשיו
      </Link>
    </Sheet>
  );
}

function Fact({ label, value, Icon }: { label: string; value: string; Icon?: React.ElementType }) {
  return (
    <div className="rounded-2xl bg-canvas px-2 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 flex items-center justify-center gap-1 text-[15px] font-semibold">
        {Icon && <Icon size={16} />}
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}
