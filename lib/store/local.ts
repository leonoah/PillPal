import { DEFAULT_SETTINGS, type HouseholdData } from "../types";
import type { Backend } from "./backend";

const EMPTY: HouseholdData = { meds: [], items: [], logs: [], events: [], settings: DEFAULT_SETTINGS };

/** Demo backend: keeps everything in this browser's localStorage. */
export function localBackend(key: string): Backend {
  const storageKey = `pillpal:data:${key}`;
  const listeners = new Set<(d: HouseholdData) => void>();

  const read = (): HouseholdData => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return EMPTY;
      const parsed = JSON.parse(raw) as Partial<HouseholdData>;
      return {
        meds: parsed.meds ?? [],
        items: parsed.items ?? [],
        logs: parsed.logs ?? [],
        events: parsed.events ?? [],
        settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      };
    } catch {
      return EMPTY;
    }
  };

  const write = (fn: (d: HouseholdData) => HouseholdData) => {
    const next = fn(read());
    localStorage.setItem(storageKey, JSON.stringify(next));
    listeners.forEach((l) => l(next));
    return Promise.resolve();
  };

  const onStorage = (e: StorageEvent) => {
    if (e.key === storageKey) {
      const d = read();
      listeners.forEach((l) => l(d));
    }
  };

  return {
    kind: "local",
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) window.addEventListener("storage", onStorage);
      listener(read());
      return () => {
        listeners.delete(listener);
        if (!listeners.size) window.removeEventListener("storage", onStorage);
      };
    },
    upsertMed: (med) =>
      write((d) => ({ ...d, meds: [...d.meds.filter((m) => m.id !== med.id), med] })),
    deleteMed: (id) => write((d) => ({ ...d, meds: d.meds.filter((m) => m.id !== id) })),
    writeItems: (upserts, deletes = []) =>
      write((d) => {
        const drop = new Set([...deletes, ...upserts.map((u) => u.id)]);
        return { ...d, items: [...d.items.filter((i) => !drop.has(i.id)), ...upserts] };
      }),
    setLog: (log) => write((d) => ({ ...d, logs: [...d.logs.filter((l) => l.id !== log.id), log] })),
    deleteLog: (id) => write((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== id) })),
    saveSettings: (settings) => write((d) => ({ ...d, settings })),
    upsertEvent: (ev) => write((d) => ({ ...d, events: [...d.events.filter((e) => e.id !== ev.id), ev] })),
    deleteEvent: (id) => write((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) })),
    async moveTo(newKey) {
      const raw = localStorage.getItem(storageKey);
      if (raw) localStorage.setItem(`pillpal:data:${newKey}`, raw);
      localStorage.removeItem(storageKey);
    },
  };
}
