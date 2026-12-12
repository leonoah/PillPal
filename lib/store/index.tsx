"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { firebaseConfigured } from "../firebase";
import { newHouseholdKey, randomId } from "../id";
import { addDays, effectiveFrom, itemsForWeek, overlaps, type DoseInstance } from "../schedule";
import type { CareEvent, HouseholdData, LogStatus, Medication, PlanItem, Settings } from "../types";
import type { Backend } from "./backend";
import { firestoreBackend } from "./firestore";
import { localBackend } from "./local";

export interface NewTime {
  time: string;
  dose: string;
}

interface StoreValue {
  householdKey: string;
  backendKind: Backend["kind"];
  data: HouseholdData | null;
  now: Date;
  saveMed(med: Medication): Promise<void>;
  /** Adds a schedule for a medication, in force from `from` (never earlier than today). */
  addSchedule(
    medId: string,
    times: NewTime[],
    days: number[],
    from: Date,
    opts?: { monthDays?: number[]; until?: Date | null },
  ): Promise<PlanItem[]>;
  /** Changes an item from `from` (never earlier than now); past doses keep the old version. */
  changeItem(item: PlanItem, patch: Partial<Pick<PlanItem, "dose" | "time" | "days">>, from?: Date): Promise<void>;
  /** Removes a med from "my meds" and stops all its doses from now on. History is kept. */
  removeMed(med: Medication): Promise<void>;
  /** Deletes an item outright (used to undo an add that just happened). */
  deleteItem(item: PlanItem): Promise<void>;
  /** Stops an item from `from` (never earlier than now). */
  stopItem(item: PlanItem, from?: Date): Promise<void>;
  /** Replaces the plan from `targetWeek` on with a copy of `sourceWeek` (or nothing). */
  copyWeek(sourceWeek: Date | null, targetWeek: Date): Promise<void>;
  markDose(dose: DoseInstance, status: LogStatus, by: string): Promise<void>;
  undoDose(dose: DoseInstance): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  /** Saves a planned test / treatment / follow-up (new when id is empty). */
  saveEvent(ev: Omit<CareEvent, "id" | "createdAt"> & { id?: string; createdAt?: string }): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  /** Moves the household to a new random link; the old link stops working. Returns the new key. */
  rotateLink(): Promise<string>;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ householdKey, children }: { householdKey: string; children: ReactNode }) {
  const backend = useMemo<Backend>(
    () => (firebaseConfigured ? firestoreBackend(householdKey) : localBackend(householdKey)),
    [householdKey],
  );
  const [data, setData] = useState<HouseholdData | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => backend.subscribe(setData), [backend]);
  useEffect(() => {
    localStorage.setItem("pillpal:last-household", householdKey);
  }, [householdKey]);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const value = useMemo<StoreValue>(() => {
    const items = () => data?.items ?? [];
    // An item nobody marked yet can simply be deleted; one with marked doses is ended, to keep the history.
    const logged = new Set((data?.logs ?? []).map((l) => l.itemId));
    // Only when the change starts now; a change from next week must leave this week as it is.
    const isNow = (atIso: string) => new Date(atIso).getTime() <= Date.now() + 5_000;
    const endOrDelete = (it: PlanItem, atIso: string, upserts: PlanItem[], deletes: string[]) => {
      if (it.start >= atIso || (isNow(atIso) && !logged.has(it.id))) deletes.push(it.id);
      else upserts.push({ ...it, end: atIso });
    };
    return {
      householdKey,
      backendKind: backend.kind,
      data,
      now,
      saveMed: (med) => backend.upsertMed(med),
      async addSchedule(medId, times, days, from, opts) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const start = from.getTime() > today.getTime() ? from : today;
        const created: PlanItem[] = times.map((t) => ({
          id: randomId(),
          medId,
          time: t.time,
          dose: t.dose,
          days: [...days].sort((a, b) => a - b),
          start: start.toISOString(),
          // `until` is the last day (inclusive): the item ends at the start of the next day.
          end: opts?.until ? addDays(opts.until, 1).toISOString() : null,
          ...(opts?.monthDays?.length ? { monthDays: [...opts.monthDays].sort((a, b) => a - b) } : {}),
        }));
        await backend.writeItems(created);
        return created;
      },
      async changeItem(item, patch, from) {
        const nowIso = effectiveFrom(from ?? new Date(0), new Date()).toISOString();
        // No dose of it was marked yet: just edit it. Otherwise keep the old version for the history.
        if (item.start >= nowIso || (isNow(nowIso) && !logged.has(item.id))) {
          await backend.writeItems([{ ...item, ...patch }]);
          return;
        }
        const next: PlanItem = { ...item, ...patch, id: randomId(), start: nowIso, end: item.end };
        await backend.writeItems([{ ...item, end: nowIso }, next]);
      },
      async removeMed(med) {
        const nowIso = new Date().toISOString();
        const upserts: PlanItem[] = [];
        const deletes: string[] = [];
        for (const it of items()) {
          if (it.medId !== med.id || (it.end && it.end <= nowIso)) continue;
          endOrDelete(it, nowIso, upserts, deletes);
        }
        await backend.writeItems(upserts, deletes);
        await backend.upsertMed({ ...med, archived: true });
      },
      deleteItem: (item) => backend.writeItems([], [item.id]),
      async stopItem(item, from) {
        const nowIso = effectiveFrom(from ?? new Date(0), new Date()).toISOString();
        const upserts: PlanItem[] = [];
        const deletes: string[] = [];
        endOrDelete(item, nowIso, upserts, deletes);
        await backend.writeItems(upserts, deletes);
      },
      async copyWeek(sourceWeek, targetWeek) {
        const eff = effectiveFrom(targetWeek, new Date());
        const effIso = eff.toISOString();
        const upserts: PlanItem[] = [];
        const deletes: string[] = [];
        for (const it of items()) {
          if (!overlaps(it, eff, new Date(8640000000000000))) continue;
          endOrDelete(it, effIso, upserts, deletes);
        }
        if (sourceWeek) {
          for (const it of itemsForWeek(items(), sourceWeek)) {
            upserts.push({ ...it, id: randomId(), start: effIso, end: null });
          }
        }
        await backend.writeItems(upserts, deletes);
      },
      markDose: (dose, status, by) =>
        backend.setLog({
          id: dose.key,
          date: dose.date,
          itemId: dose.item.id,
          medId: dose.med.id,
          status,
          by,
          at: new Date().toISOString(),
        }),
      undoDose: (dose) => backend.deleteLog(dose.key),
      saveSettings: (s) => backend.saveSettings(s),
      saveEvent: (ev) =>
        backend.upsertEvent({ ...ev, id: ev.id || randomId(), createdAt: ev.createdAt ?? new Date().toISOString() }),
      deleteEvent: (id) => backend.deleteEvent(id),
      async rotateLink() {
        const key = newHouseholdKey();
        await backend.moveTo(key);
        localStorage.setItem("pillpal:last-household", key);
        return key;
      },
    };
  }, [backend, data, householdKey, now]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

/** Name used when this device marks a dose ("אבא", "אמא"...). */
export function useDeviceName(): [string, (n: string) => void] {
  const [name, setName] = useState("");
  useEffect(() => setName(localStorage.getItem("pillpal:me") ?? ""), []);
  return [
    name,
    (n: string) => {
      localStorage.setItem("pillpal:me", n);
      setName(n);
    },
  ];
}
