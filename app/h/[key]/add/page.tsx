"use client";

import { Check, ChevronRight, Loader2, Pencil, Plus, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { COLORS, CONDITIONS, MED_ICONS, ROUTE_ORDER, ROUTES } from "@/components/icons";
import { Loading } from "@/components/Loading";
import { MedBadge } from "@/components/MedBadge";
import { searchDrugs, type Drug } from "@/lib/drugSearch";
import { randomId } from "@/lib/id";
import { DAY_SHORT, dateKey, parseDateKey, weekStart } from "@/lib/schedule";
import { useStore, type NewTime } from "@/lib/store";
import type { ConditionKey, Medication } from "@/lib/types";

const TIME_CHIPS = ["07:00", "08:00", "12:00", "14:00", "16:00", "18:00", "20:00", "21:00"];
const DOSE_CHIPS = ["1 כדור", "½ כדור", "1 קפסולה", "2.5 מ״ל", "5 מ״ל", "10 מ״ל"];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
/** Default icons for new meds, so each one looks different before anyone customizes it. */
const KID_ICONS = ["star", "heart", "sun", "moon", "rabbit", "fish", "flower", "rocket", "cat", "bird"];

type Step = "find" | "look" | "times" | "days";

export default function AddPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Wizard />
    </Suspense>
  );
}

function Wizard() {
  const { data, householdKey, saveMed, addSchedule } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("edit");
  const cabinetOnly = params.get("cabinet") === "1";
  const week = params.get("week");
  const back = `/h/${householdKey}/plan${week ? `?week=${week}` : ""}`;

  const [step, setStep] = useState<Step>(editId ? "look" : "find");
  const [med, setMed] = useState<Medication | null>(null);
  const [isNew, setIsNew] = useState(true);
  const [times, setTimes] = useState<NewTime[]>([]);
  const [days, setDays] = useState<number[]>(ALL_DAYS);
  const [repeat, setRepeat] = useState<Repeat>(() => {
    const today = dateKey(new Date());
    const ws = week ? dateKey(weekStart(parseDateKey(week))) : today;
    return { mode: "week", monthDays: [], start: ws > today ? ws : today, until: "" };
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editId && data && !med) {
      const m = data.meds.find((x) => x.id === editId);
      if (m) {
        setMed(m);
        setIsNew(false);
      }
    }
  }, [editId, data, med]);

  if (!data) return <Loading />;

  const steps: Step[] = editId
    ? ["look"]
    : cabinetOnly
      ? ["find", "look"]
      : isNew
        ? ["find", "look", "times", "days"]
        : ["find", "times", "days"];
  const saveOnLook = Boolean(editId) || cabinetOnly;
  const idx = steps.indexOf(step);
  const goBack = () => (idx > 0 ? setStep(steps[idx - 1]) : router.push(back));
  const next = () => setStep(steps[idx + 1]);

  const pick = (m: Medication, fromCabinet: boolean) => {
    setMed(m);
    setIsNew(!fromCabinet);
    setStep(fromCabinet ? "times" : "look");
  };

  const finish = async () => {
    if (!med) return;
    setSaving(true);
    if (isNew || editId) await saveMed(med);
    if (!saveOnLook) {
      const from = repeat.start > dateKey(new Date()) ? parseDateKey(repeat.start) : new Date();
      await addSchedule(med.id, times, days, from, {
        monthDays: repeat.mode === "month" ? repeat.monthDays : undefined,
        until: repeat.until ? parseDateKey(repeat.until) : null,
      });
    }
    router.push(back);
  };

  const usedColors = new Set(data.meds.map((m) => m.color));

  return (
    <main className="flex min-h-dvh flex-col bg-paper px-5 pt-[max(env(safe-area-inset-top),1rem)]">
      <div className="mb-6 flex items-center gap-3">
        <button onClick={goBack} className="btn btn-quiet h-10 w-10" aria-label="חזרה">
          <ChevronRight size={22} />
        </button>
        <div className="flex flex-1 justify-center gap-1.5">
          {steps.map((s, i) => (
            <span
              key={s}
              className={`h-1.5 rounded-full transition-all ${i <= idx ? "w-6 bg-accent" : "w-3 bg-line"}`}
            />
          ))}
        </div>
        <button onClick={() => router.push(back)} className="btn btn-quiet h-10 w-10" aria-label="ביטול">
          <X size={20} />
        </button>
      </div>

      {step === "find" && (
        <FindStep cabinet={cabinetOnly ? [] : data.meds.filter((m) => !m.archived)} allMeds={data.meds} usedColors={usedColors} onPick={pick} />
      )}
      {step === "look" && med && (
        <LookStep
          med={med}
          onChange={setMed}
          onNext={saveOnLook ? finish : next}
          nextLabel={editId ? "שמירה" : cabinetOnly ? "הוספה לתרופות שלי" : "הבא"}
          saving={saving}
        />
      )}
      {step === "times" && med && <TimesStep med={med} times={times} onChange={setTimes} onNext={next} />}
      {step === "days" && med && (
        <DaysStep
          med={med}
          times={times}
          days={days}
          onChange={setDays}
          repeat={repeat}
          onRepeat={setRepeat}
          onSave={finish}
          saving={saving}
        />
      )}
    </main>
  );
}

function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-[30px] font-extrabold leading-tight">{children}</h1>
      {sub && <p className="mt-1 text-muted">{sub}</p>}
    </div>
  );
}

function BottomButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="pb-safe sticky bottom-0 mt-auto bg-gradient-to-t from-white via-white to-white/0 pt-6">
      <button className="btn btn-primary h-14 w-full text-lg disabled:opacity-40" onClick={onClick} disabled={disabled}>
        {children}
      </button>
    </div>
  );
}

/* ---------- Step 1: find the medication ---------- */

function FindStep({
  cabinet,
  allMeds,
  usedColors,
  onPick,
}: {
  cabinet: Medication[];
  allMeds: Medication[];
  usedColors: Set<string>;
  onPick: (m: Medication, fromCabinet: boolean) => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Drug[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      const found = await searchDrugs(term);
      if (live) {
        setHits(found);
        setLoading(false);
      }
    }, 120);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const term = q.trim().toLowerCase();
  const fromCabinet = cabinet.filter(
    (m) => !term || m.name.toLowerCase().includes(term) || (m.nameEn ?? "").toLowerCase().includes(term),
  );
  const freeColor = Object.keys(COLORS).find((c) => !usedColors.has(c)) ?? "blue";
  const usedIcons = new Set(allMeds.map((m) => m.icon));
  const freeIcon = KID_ICONS.find((i) => !usedIcons.has(i)) ?? "pill";

  const fresh = (name: string, extra: Partial<Medication> = {}): Medication => ({
    id: randomId(),
    name,
    route: "capsule",
    color: freeColor,
    icon: freeIcon,
    condition: "none",
    createdAt: new Date().toISOString(),
    ...extra,
  });

  return (
    <>
      <Title sub="בעברית או באנגלית">איזו תרופה?</Title>
      <label className="mb-5 flex h-13 items-center gap-2 rounded-2xl bg-canvas px-4">
        <Search size={20} className="text-muted" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="למשל: אקמול, Augmentin"
          className="h-13 flex-1 bg-transparent text-lg outline-none placeholder:text-muted/70"
        />
        {loading && <Loader2 size={18} className="animate-spin text-muted" />}
      </label>

      {fromCabinet.length > 0 && (
        <Section title="מארון התרופות שלכם">
          {fromCabinet.map((m) => (
            <Row key={m.id} onClick={() => onPick(m, true)} badge={<MedBadge med={m} size={40} />} title={m.name} sub={ROUTES[m.route].label} />
          ))}
        </Section>
      )}

      {hits.length > 0 && (
        <Section title="ממאגר משרד הבריאות">
          {hits.map((h) => (
            <Row
              key={h.regNum}
              onClick={() =>
                onPick(
                  fresh(h.he || h.en, { nameEn: h.en || undefined, regNum: h.regNum, route: h.route ?? "capsule" }),
                  false,
                )
              }
              title={h.he || h.en}
              sub={[h.en, h.form, h.active.toLowerCase()].filter(Boolean).join(" · ")}
            />
          ))}
        </Section>
      )}

      {term.length >= 2 && (
        <button
          onClick={() => onPick(fresh(q.trim()), false)}
          className="card mb-6 flex w-full items-center gap-3 p-4 text-start ring-1 ring-line"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white">
            <Plus size={22} />
          </span>
          <span className="text-[17px]">
            הוספה ידנית: <b>{q.trim()}</b>
          </span>
        </button>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold text-muted">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-canvas">{children}</div>
    </section>
  );
}

function Row({ onClick, badge, title, sub }: { onClick: () => void; badge?: React.ReactNode; title: string; sub?: string }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-start active:bg-line/60">
      {badge}
      <div className="min-w-0">
        <div className="truncate text-[17px] font-medium">{title}</div>
        {sub && <div className="truncate text-sm text-muted" dir="auto">{sub}</div>}
      </div>
    </button>
  );
}

/* ---------- Step 3: color, icon, condition ---------- */

function LookStep({
  med,
  onChange,
  onNext,
  nextLabel,
  saving,
}: {
  med: Medication;
  onChange: (m: Medication) => void;
  onNext: () => void;
  nextLabel: string;
  saving: boolean;
}) {
  return (
    <>
      <div className="mb-6 flex flex-col items-center gap-3">
        <MedBadge med={med} size={88} />
        <label className="flex w-full items-center gap-2 rounded-2xl bg-canvas px-4">
          <Pencil size={18} className="shrink-0 text-muted" />
          <input
            value={med.name}
            onChange={(e) => onChange({ ...med, name: e.target.value })}
            className="h-13 min-w-0 flex-1 bg-transparent text-center text-xl font-bold outline-none"
            aria-label="שם התרופה"
            placeholder="שם התרופה"
          />
        </label>
      </div>
      <h2 className="mb-2 text-sm font-semibold text-muted">איך נותנים?</h2>
      <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1">
        {ROUTE_ORDER.map((r) => {
          const { Icon, label } = ROUTES[r];
          const on = r === med.route;
          return (
            <button
              key={r}
              onClick={() => onChange({ ...med, route: r })}
              className={`flex shrink-0 flex-col items-center gap-1 rounded-2xl px-3 py-2.5 transition active:scale-95 ${
                on ? "bg-accent text-white" : "bg-canvas"
              }`}
            >
              <Icon size={26} strokeWidth={1.8} />
              <span className="text-[13px] font-semibold">{label}</span>
            </button>
          );
        })}
      </div>
      <h2 className="mb-2 text-sm font-semibold text-muted">צבע</h2>
      <div className="mb-6 grid grid-cols-5 gap-3">
        {Object.entries(COLORS).map(([k, c]) => (
          <button
            key={k}
            onClick={() => onChange({ ...med, color: k })}
            aria-label={c.label}
            className="flex aspect-square items-center justify-center rounded-full transition active:scale-90"
            style={{ background: c.hex, boxShadow: med.color === k ? `0 0 0 3px white, 0 0 0 5px ${c.hex}` : undefined }}
          >
            {med.color === k && <Check size={22} color="white" strokeWidth={3} />}
          </button>
        ))}
      </div>
      <h2 className="mb-2 text-sm font-semibold text-muted">סמל</h2>
      <div className="mb-6 grid grid-cols-5 gap-2.5">
        {Object.entries(MED_ICONS).map(([k, Icon]) => {
          const on = med.icon === k;
          return (
            <button
              key={k}
              onClick={() => onChange({ ...med, icon: k })}
              className={`flex aspect-square items-center justify-center rounded-2xl transition active:scale-90 ${
                on ? "bg-accent text-white" : "bg-canvas text-ink"
              }`}
            >
              <Icon size={26} />
            </button>
          );
        })}
      </div>
      <h2 className="mb-2 text-sm font-semibold text-muted">תנאי</h2>
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(CONDITIONS) as ConditionKey[]).map((k) => {
          const { label, Icon } = CONDITIONS[k];
          const on = med.condition === k;
          return (
            <button
              key={k}
              onClick={() => onChange({ ...med, condition: k })}
              className={`btn h-11 px-4 ${on ? "bg-accent text-white" : "btn-quiet"}`}
            >
              {Icon && <Icon size={17} />} {label}
            </button>
          );
        })}
      </div>
      <input
        value={med.note ?? ""}
        onChange={(e) => onChange({ ...med, note: e.target.value || undefined })}
        placeholder="הערה (לא חובה), למשל: לנער לפני שימוש"
        className="mb-4 h-12 w-full rounded-2xl bg-canvas px-4 outline-none"
      />
      <BottomButton onClick={onNext} disabled={!med.name.trim() || saving}>
        {nextLabel}
      </BottomButton>
    </>
  );
}

/* ---------- Step 4: times and doses ---------- */

function TimesStep({
  med,
  times,
  onChange,
  onNext,
}: {
  med: Medication;
  times: NewTime[];
  onChange: (t: NewTime[]) => void;
  onNext: () => void;
}) {
  const [custom, setCustom] = useState("");
  const lastDose = times.at(-1)?.dose ?? "";
  const sorted = useMemo(() => [...times].sort((a, b) => a.time.localeCompare(b.time)), [times]);

  const toggle = (time: string) => {
    if (times.some((t) => t.time === time)) onChange(times.filter((t) => t.time !== time));
    else onChange([...times, { time, dose: lastDose }]);
  };
  const setDose = (time: string, dose: string) =>
    onChange(times.map((t) => (t.time === time ? { ...t, dose } : t)));

  return (
    <>
      <div className="mb-2 flex items-center gap-3">
        <MedBadge med={med} size={40} />
        <span className="text-lg font-semibold">{med.name}</span>
      </div>
      <Title sub="אפשר לבחור כמה שעות">באילו שעות?</Title>
      <div className="mb-3 grid grid-cols-4 gap-2">
        {TIME_CHIPS.map((t) => {
          const on = times.some((x) => x.time === t);
          return (
            <button
              key={t}
              onClick={() => toggle(t)}
              className={`h-12 rounded-2xl text-[17px] font-semibold tabular-nums transition active:scale-95 ${
                on ? "bg-accent text-white" : "bg-canvas"
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>
      <div className="mb-6 flex gap-2">
        <input
          type="time"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          className="h-12 flex-1 rounded-2xl bg-canvas px-4 text-[17px] outline-none"
          aria-label="שעה אחרת"
        />
        <button
          className="btn btn-quiet h-12 px-5 disabled:opacity-40"
          disabled={!custom || times.some((t) => t.time === custom)}
          onClick={() => {
            toggle(custom);
            setCustom("");
          }}
        >
          <Plus size={18} /> שעה אחרת
        </button>
      </div>

      {sorted.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold text-muted">כמה בכל פעם?</h2>
          <div className="space-y-3">
            {sorted.map((t) => (
              <div key={t.time} className="rounded-2xl bg-canvas p-3">
                <div className="mb-2 flex items-center gap-3">
                  <span className="text-lg font-bold tabular-nums">{t.time}</span>
                  <input
                    value={t.dose}
                    onChange={(e) => setDose(t.time, e.target.value)}
                    placeholder="כמות, למשל 5 מ״ל"
                    className="h-11 flex-1 rounded-xl bg-paper px-3 text-[17px] outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DOSE_CHIPS.map((d) => (
                    <button
                      key={d}
                      onClick={() => setDose(t.time, d)}
                      className={`h-8 rounded-full px-3 text-sm ${t.dose === d ? "bg-accent text-white" : "bg-paper"}`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <BottomButton onClick={onNext} disabled={!times.length || times.some((t) => !t.dose.trim())}>
        הבא
      </BottomButton>
    </>
  );
}

/* ---------- Step 5: when it starts and how it repeats ---------- */

interface Repeat {
  mode: "week" | "month";
  monthDays: number[];
  start: string; // YYYY-MM-DD
  until: string; // YYYY-MM-DD or ""
}

function DaysStep({
  med,
  times,
  days,
  onChange,
  repeat,
  onRepeat,
  onSave,
  saving,
}: {
  med: Medication;
  times: NewTime[];
  days: number[];
  onChange: (d: number[]) => void;
  repeat: Repeat;
  onRepeat: (r: Repeat) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const every = days.length === 7;
  const R = ROUTES[med.route];
  const today = dateKey(new Date());
  const field = "h-12 w-full rounded-2xl bg-canvas px-4 text-[17px] outline-none";
  const ok = repeat.mode === "week" ? days.length > 0 : repeat.monthDays.length > 0;
  const fmt = (k: string) => parseDateKey(k).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", year: "numeric" });
  const summary =
    repeat.mode === "month"
      ? repeat.monthDays.length
        ? `ב־${[...repeat.monthDays].sort((a, b) => a - b).join(", ")} בכל חודש`
        : "לא נבחרו תאריכים"
      : every
        ? "כל יום"
        : days.length
          ? [...days].sort((a, b) => a - b).map((d) => DAY_SHORT[d]).join(" ")
          : "לא נבחרו ימים";
  return (
    <>
      <Title>מתי?</Title>
      <div className="mb-5 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">מתחילים ב־</span>
          <input
            type="date"
            className={field}
            min={today}
            value={repeat.start}
            onChange={(e) => onRepeat({ ...repeat, start: e.target.value || today })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-muted">עד (לא חובה)</span>
          <input
            type="date"
            className={field}
            min={repeat.start}
            value={repeat.until}
            onChange={(e) => onRepeat({ ...repeat, until: e.target.value })}
          />
        </label>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          onClick={() => onRepeat({ ...repeat, mode: "week" })}
          className={`h-12 rounded-2xl text-[17px] font-semibold ${repeat.mode === "week" ? "bg-accent text-white" : "bg-canvas"}`}
        >
          ימים בשבוע
        </button>
        <button
          onClick={() =>
            onRepeat({
              ...repeat,
              mode: "month",
              monthDays: repeat.monthDays.length ? repeat.monthDays : [parseDateKey(repeat.start).getDate()],
            })
          }
          className={`h-12 rounded-2xl text-[17px] font-semibold ${repeat.mode === "month" ? "bg-accent text-white" : "bg-canvas"}`}
        >
          תאריך בחודש
        </button>
      </div>

      {repeat.mode === "week" ? (
        <>
          <div className="mb-3 flex gap-2">
            <button
              onClick={() => onChange(ALL_DAYS)}
              className={`h-9 rounded-full px-4 text-[15px] font-semibold ${every ? "bg-accent text-white" : "bg-canvas"}`}
            >
              כל יום
            </button>
            <button
              onClick={() => every && onChange([])}
              className={`h-9 rounded-full px-4 text-[15px] font-semibold ${!every ? "bg-accent text-white" : "bg-canvas"}`}
            >
              ימים מסוימים
            </button>
          </div>
          <div className="mb-8 flex justify-between">
            {ALL_DAYS.map((d) => {
              const on = days.includes(d);
              return (
                <button
                  key={d}
                  onClick={() => onChange(on ? days.filter((x) => x !== d) : [...days, d])}
                  className={`h-11 w-11 rounded-full text-[15px] font-semibold transition active:scale-90 ${
                    on ? "bg-accent text-white" : "bg-canvas text-muted"
                  }`}
                >
                  {DAY_SHORT[d]}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm text-muted">בוחרים באילו תאריכים בכל חודש:</p>
          <div className="mb-8 grid grid-cols-7 gap-1.5">
            {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => {
              const on = repeat.monthDays.includes(n);
              return (
                <button
                  key={n}
                  onClick={() =>
                    onRepeat({
                      ...repeat,
                      monthDays: on ? repeat.monthDays.filter((x) => x !== n) : [...repeat.monthDays, n],
                    })
                  }
                  className={`aspect-square rounded-xl text-[15px] font-semibold tabular-nums transition active:scale-90 ${
                    on ? "bg-accent text-white" : "bg-canvas text-muted"
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="card p-4 ring-1 ring-line">
        <div className="mb-3 flex items-center gap-3">
          <MedBadge med={med} size={48} />
          <div>
            <div className="text-lg font-bold">{med.name}</div>
            <div className="flex items-center gap-1 text-sm text-muted">
              <R.Icon size={14} /> {R.label}
              {med.condition !== "none" && ` · ${CONDITIONS[med.condition].label}`}
            </div>
          </div>
        </div>
        <ul className="space-y-1 text-[15px]">
          {[...times]
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((t) => (
              <li key={t.time} className="flex justify-between">
                <span className="font-semibold tabular-nums">{t.time}</span>
                <span>{t.dose}</span>
              </li>
            ))}
        </ul>
        <div className="mt-3 text-sm text-muted">
          {summary} · {repeat.start === today ? "מהיום" : `מ־${fmt(repeat.start)}`}
          {repeat.until ? ` עד ${fmt(repeat.until)}` : ""}
        </div>
      </div>
      <BottomButton onClick={onSave} disabled={!ok || saving}>
        {saving ? <Loader2 className="animate-spin" /> : <Check size={20} />} הוספה ליומן
      </BottomButton>
    </>
  );
}
