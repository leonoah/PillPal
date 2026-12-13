"use client";

import { Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MedBadge } from "./MedBadge";
import { repeatLabel } from "@/lib/schedule";
import { useStore } from "@/lib/store";
import type { Medication, PlanItem } from "@/lib/types";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const HOURS = Array.from({ length: 18 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`); // 06:00 to 23:00

interface Drag {
  med: Medication;
  /** Set when moving a scheduled time rather than adding a new one. */
  item?: PlanItem;
  x: number;
  y: number;
}

/**
 * "My meds" palette above an hourly timeline. Drag a med onto an hour (or tap the med, then the hour)
 * and it is added every day of the week, with the dose it had last time.
 * A med already on the timeline can be dragged to another hour to move it.
 */
export function QuickPlanner({
  weekItems,
  from,
  readOnly,
  addHref,
  editHref,
  onOpenItem,
}: {
  weekItems: PlanItem[];
  from: Date;
  readOnly: boolean;
  addHref: string;
  editHref: (medId: string) => string;
  onOpenItem: (id: string) => void;
}) {
  const { data, addSchedule, deleteItem, removeMed, changeItem } = useStore();
  const [confirmDel, setConfirmDel] = useState(false);
  const meds = useMemo(() => (data?.meds ?? []).filter((m) => !m.archived), [data]);
  const medsById = useMemo(() => new Map(meds.map((m) => [m.id, m])), [meds]);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; item?: PlanItem } | null>(null);
  const press = useRef<{ med: Medication; item?: PlanItem; x: number; y: number; id: number; dragging: boolean } | null>(null);
  const justDragged = useRef(false);
  const paletteRef = useRef<HTMLDivElement>(null);
  const scrollDir = useRef(0);

  /** Last dose used for a med, so a new time can be added in one move. */
  const lastDose = useCallback(
    (medId: string) =>
      [...(data?.items ?? [])]
        .filter((i) => i.medId === medId && i.dose.trim())
        .sort((a, b) => b.start.localeCompare(a.start))[0]?.dose ?? "",
    [data],
  );

  const slots = useMemo(() => {
    const set = new Set(HOURS);
    for (const it of weekItems) set.add(it.time);
    return [...set].sort();
  }, [weekItems]);

  const drop = useCallback(
    async (med: Medication, time: string) => {
      if (weekItems.some((i) => i.medId === med.id && i.time === time)) {
        setToast({ text: `${med.name} כבר נמצאת ב־${time}` });
        return;
      }
      const dose = lastDose(med.id);
      const [created] = await addSchedule(med.id, [{ time, dose }], ALL_DAYS, from);
      if (!dose) {
        onOpenItem(created.id); // no dose known yet: ask for it right away
        return;
      }
      setToast({ text: `${med.name} ב־${time} · ${dose}`, item: created });
    },
    [weekItems, lastDose, addSchedule, from, onOpenItem],
  );

  const moveItem = useCallback(
    async (med: Medication, item: PlanItem, time: string) => {
      if (item.time === time) return;
      if (weekItems.some((i) => i.medId === med.id && i.time === time)) {
        setToast({ text: `${med.name} כבר נמצאת ב־${time}` });
        return;
      }
      await changeItem(item, { time }, from);
      setToast({ text: `${med.name} הועברה ל־${time}` });
    },
    [weekItems, changeItem, from],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Auto-scroll the page while dragging near the top or bottom edge.
  useEffect(() => {
    if (!drag) return;
    let raf = 0;
    const tick = () => {
      if (scrollDir.current) window.scrollBy(0, scrollDir.current * 10);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [drag]);

  useEffect(() => {
    const slotAt = (x: number, y: number) =>
      (document.elementFromPoint(x, y)?.closest("[data-slot]") as HTMLElement | null)?.dataset.slot ?? null;

    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (!p.dragging) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
        p.dragging = true;
        setSelected(null);
      }
      e.preventDefault();
      setDrag({ med: p.med, item: p.item, x: e.clientX, y: e.clientY });
      setHover(slotAt(e.clientX, e.clientY));
      const top = paletteRef.current?.getBoundingClientRect().bottom ?? 0;
      scrollDir.current = e.clientY > window.innerHeight - 90 ? 1 : e.clientY < top + 30 ? -1 : 0;
    };
    const up = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      press.current = null;
      scrollDir.current = 0;
      if (p.dragging) {
        const slot = slotAt(e.clientX, e.clientY);
        setDrag(null);
        setHover(null);
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 50);
        if (slot) void (p.item ? moveItem(p.med, p.item, slot) : drop(p.med, slot));
      } else if (!p.item) {
        setConfirmDel(false);
        setSelected((s) => (s === p.med.id ? null : p.med.id));
      }
    };
    const cancel = () => {
      press.current = null;
      scrollDir.current = 0;
      setDrag(null);
      setHover(null);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [drop, moveItem]);

  const selectedMed = selected ? medsById.get(selected) : undefined;
  const byTime = new Map<string, PlanItem[]>();
  for (const it of weekItems) {
    if (!byTime.has(it.time)) byTime.set(it.time, []);
    byTime.get(it.time)!.push(it);
  }

  return (
    <>
      {!readOnly && (
        <div
          ref={paletteRef}
          className="sticky top-0 z-20 -mx-5 mb-3 bg-canvas/90 px-5 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-xl"
        >
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[15px] font-bold">התרופות שלי</h2>
            <span className="text-xs text-muted">
              {selectedMed ? "עכשיו הקישו על שעה" : "גוררים לשעה. גם תרופה בציר אפשר לגרור לשעה אחרת"}
            </span>
          </div>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {meds.map((m) => {
              const on = selected === m.id;
              return (
                <button
                  key={m.id}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    press.current = { med: m, x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false };
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ touchAction: "pan-x", WebkitTouchCallout: "none" }}
                  className={`flex w-[76px] shrink-0 select-none flex-col items-center gap-1 rounded-2xl px-1 py-2 transition ${
                    on ? "bg-paper shadow-md ring-2 ring-accent" : "bg-paper/70"
                  } ${drag?.med.id === m.id ? "opacity-40" : ""}`}
                >
                  <MedBadge med={m} size={42} />
                  <span className="line-clamp-2 w-full text-center text-[12px] font-semibold leading-tight">{m.name}</span>
                </button>
              );
            })}
            <Link
              href={addHref}
              className="flex w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line py-2 text-muted"
            >
              <Plus size={24} />
              <span className="text-[12px] font-semibold">תרופה חדשה</span>
            </Link>
          </div>
          {selectedMed && (
            <div className="mt-2 flex items-center gap-2 rounded-2xl bg-paper px-3 py-2 text-sm">
              <MedBadge med={selectedMed} size={26} />
              <span className="flex-1 truncate font-semibold">{selectedMed.name}</span>
              <Link href={editHref(selectedMed.id)} className="btn btn-quiet h-8 px-3 text-sm">
                <Pencil size={14} /> שם ומראה
              </Link>
              <button
                onClick={() => setConfirmDel(true)}
                className="btn btn-quiet h-8 w-8 text-[#d9534f]"
                aria-label="מחיקת התרופה"
              >
                <Trash2 size={15} />
              </button>
              <button onClick={() => setSelected(null)} className="btn h-8 px-2 text-sm text-muted">
                ביטול
              </button>
            </div>
          )}
          {selectedMed && confirmDel && (
            <div className="mt-2 rounded-2xl bg-paper p-3 text-sm">
              <p className="mb-2">
                למחוק את <b>{selectedMed.name}</b> מהתרופות שלי? כל המנות שלה יופסקו מעכשיו. ההיסטוריה נשמרת.
              </p>
              <div className="flex gap-2">
                <button
                  className="btn h-9 flex-1 bg-[#d9534f] text-white"
                  onClick={async () => {
                    const m = selectedMed;
                    setConfirmDel(false);
                    setSelected(null);
                    await removeMed(m);
                    setToast({ text: `${m.name} נמחקה` });
                  }}
                >
                  <Trash2 size={15} /> מחיקה
                </button>
                <button className="btn btn-quiet h-9 flex-1" onClick={() => setConfirmDel(false)}>
                  השארה
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ol className="card overflow-hidden p-0">
        {slots.map((time) => {
          const items = byTime.get(time) ?? [];
          const hot = hover === time;
          const tappable = !readOnly && !!selectedMed;
          if (readOnly && !items.length) return null;
          return (
            <li
              key={time}
              data-slot={readOnly ? undefined : time}
              onClick={() => {
                if (tappable && selectedMed) {
                  void drop(selectedMed, time);
                  setSelected(null);
                }
              }}
              className={`flex min-h-[52px] items-center gap-3 border-b border-line/60 px-4 py-1.5 last:border-0 transition-colors ${
                hot ? "bg-[#ece8fb]" : tappable ? "active:bg-[#ece8fb]" : ""
              }`}
            >
              <span className={`w-12 shrink-0 text-[15px] font-bold tabular-nums ${items.length ? "" : "text-muted/60"}`}>
                {time}
              </span>
              <div className="flex flex-1 flex-wrap gap-1.5">
                {items.map((it) => {
                  const med = medsById.get(it.medId);
                  if (!med) return null;
                  return (
                    <button
                      key={it.id}
                      disabled={readOnly}
                      onPointerDown={(e) => {
                        if (readOnly || e.button !== 0 || selectedMed) return;
                        press.current = { med, item: it, x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false };
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      style={readOnly ? undefined : { touchAction: "none", WebkitTouchCallout: "none" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (justDragged.current) return;
                        if (tappable && selectedMed) {
                          void drop(selectedMed, time);
                          setSelected(null);
                        } else onOpenItem(it.id);
                      }}
                      className={`flex select-none items-center gap-1.5 rounded-full bg-canvas py-1 pe-3 ps-1 text-start ${
                        drag?.item?.id === it.id ? "opacity-30" : ""
                      }`}
                    >
                      <MedBadge med={med} size={28} />
                      <span className="text-[14px] font-semibold">{med.name}</span>
                      <span className="text-[13px] text-muted">
                        {it.dose || "כמות?"}
                        {(it.monthDays?.length || it.days.length < 7) && ` · ${repeatLabel(it)}`}
                      </span>
                    </button>
                  );
                })}
                {hot && drag && (
                  <span className="flex items-center gap-1.5 rounded-full bg-paper py-1 pe-3 ps-1 opacity-70 ring-2 ring-accent">
                    <MedBadge med={drag.med} size={28} />
                    <span className="text-[14px] font-semibold">{drag.med.name}</span>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {drag && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[110%] drop-shadow-xl"
          style={{ left: drag.x, top: drag.y }}
        >
          <MedBadge med={drag.med} size={56} solid />
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-0 bottom-28 z-40 mx-auto flex w-[calc(100%-2.5rem)] max-w-md items-center gap-3 rounded-[22px] bg-ink px-4 py-3 text-white shadow-xl">
          <span className="flex-1 text-[15px]">{toast.item ? `נוסף: ${toast.text}` : toast.text}</span>
          {toast.item && (
            <button
              className="flex items-center gap-1 text-[15px] font-semibold text-[#64d2ff]"
              onClick={async () => {
                const item = toast.item!;
                setToast(null);
                await deleteItem(item);
              }}
            >
              <Undo2 size={16} /> ביטול
            </button>
          )}
        </div>
      )}
    </>
  );
}
