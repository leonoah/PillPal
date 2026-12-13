"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { colorOf, iconOf, ROUTES } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { dateKey, dosesForDate } from "@/lib/schedule";
import { useStore } from "@/lib/store";

/** A screen a 6-year-old can use alone: one dose, one huge button. */
export default function AmitMode() {
  const { data, now, householdKey, markDose } = useStore();
  const [celebrate, setCelebrate] = useState(false);
  const doses = useMemo(() => (data ? dosesForDate(data, dateKey(now), now) : []), [data, now]);
  if (!data) return <Loading />;

  const name = data.settings.childName;
  const pending = doses.filter((d) => d.state === "due" || d.state === "late" || d.state === "upcoming");
  const current = pending[0];
  const canTake = current && current.state !== "upcoming";
  const color = current ? colorOf(current.med.color) : colorOf("green");

  const take = async () => {
    if (!current) return;
    await markDose(current, "given", name);
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 1800);
  };

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center px-6 pb-10 pt-[max(env(safe-area-inset-top),1rem)] text-center transition-colors duration-500"
      style={{ background: celebrate ? "#dfeedd" : current ? color.soft : "#fbefcf" }}
    >
      <Link
        href={`/h/${householdKey}`}
        className="btn absolute end-4 top-[max(env(safe-area-inset-top),1rem)] h-10 w-10 bg-paper/70"
        aria-label="יציאה ממצב עמית"
      >
        <X size={20} />
      </Link>

      {celebrate ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6">
          <div className="animate-pop flex h-44 w-44 items-center justify-center rounded-full bg-ok text-white shadow-lg">
            <Check size={110} strokeWidth={3.5} />
          </div>
          <p className="font-display animate-pop text-4xl font-black">כל הכבוד, {name}!</p>
          <p className="text-5xl">⭐️🌈⭐️</p>
        </div>
      ) : !current ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6">
          <p className="text-8xl">🦄</p>
          <p className="font-display text-4xl font-black">סיימת להיום!</p>
          <p className="text-xl text-muted">אין עוד תרופות היום</p>
        </div>
      ) : (
        <Current
          key={current.key}
          time={current.time}
          icon={current.med.icon}
          colorKey={current.med.color}
          route={current.med.route}
          dose={current.item.dose}
          canTake={!!canTake}
          late={current.state === "late"}
          remaining={pending.length}
          onTake={take}
        />
      )}
    </main>
  );
}

function Current(props: {
  time: string;
  icon: string;
  colorKey: string;
  route: keyof typeof ROUTES;
  dose: string;
  canTake: boolean;
  late: boolean;
  remaining: number;
  onTake: () => void;
}) {
  const c = colorOf(props.colorKey);
  const Icon = iconOf(props.icon);
  const R = ROUTES[props.route];
  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-6 pt-14">
      <div>
        <p className="text-2xl font-semibold text-ink/70">{props.canTake ? "עכשיו" : "התרופה הבאה ב־"}</p>
        <p className="font-display text-7xl font-black tabular-nums">{props.time}</p>
      </div>
      <div
        className="animate-pop flex h-52 w-52 items-center justify-center rounded-[30%] shadow-xl"
        style={{ background: c.hex }}
      >
        <Icon size={120} color="white" strokeWidth={2} />
      </div>
      <div className="flex items-center gap-2 rounded-full bg-paper/70 px-5 py-2 text-xl font-semibold">
        <R.Icon size={24} /> {R.label} · {props.dose}
      </div>
      {props.canTake ? (
        <button
          onClick={props.onTake}
          className="btn h-24 w-full max-w-sm bg-ok text-4xl text-white shadow-lg"
        >
          <Check size={44} strokeWidth={3.5} /> לקחתי!
        </button>
      ) : (
        <p className="text-xl text-muted">עוד לא הזמן 😊</p>
      )}
      {props.remaining > 1 && <p className="text-lg text-muted">עוד {props.remaining - 1} אחרי זו</p>}
    </div>
  );
}
