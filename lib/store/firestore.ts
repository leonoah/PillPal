import {
  collection, deleteDoc, doc, getFirestore, onSnapshot, query, setDoc, where, writeBatch,
  type Firestore,
} from "firebase/firestore";
import { firebaseApp } from "../firebase";
import { dateKey, addDays } from "../schedule";
import { DEFAULT_SETTINGS, type DoseLog, type HouseholdData, type Medication, type PlanItem, type Settings } from "../types";
import type { Backend } from "./backend";

/** How far back the live view loads dose logs. History reads further on demand. */
const LOG_DAYS = 120;

/**
 * Data lives under households/{key}. The key is the long random secret in the link;
 * see firestore.rules for why that is the access control.
 */
export function firestoreBackend(key: string): Backend {
  const db: Firestore = getFirestore(firebaseApp());
  const root = doc(db, "households", key);
  const meds = collection(root, "meds");
  const items = collection(root, "items");
  const logs = collection(root, "logs");

  return {
    kind: "firestore",
    subscribe(listener) {
      const state: Partial<HouseholdData> = {};
      const emit = () => {
        if (state.meds && state.items && state.logs && state.settings) {
          listener({ ...(state as HouseholdData) });
        }
      };
      const since = dateKey(addDays(new Date(), -LOG_DAYS));
      const unsubs = [
        onSnapshot(meds, (s) => { state.meds = s.docs.map((d) => d.data() as Medication); emit(); }),
        onSnapshot(items, (s) => { state.items = s.docs.map((d) => d.data() as PlanItem); emit(); }),
        onSnapshot(query(logs, where("date", ">=", since)), (s) => {
          state.logs = s.docs.map((d) => d.data() as DoseLog);
          emit();
        }),
        onSnapshot(root, (s) => {
          const data = s.data() as { settings?: Partial<Settings> } | undefined;
          state.settings = { ...DEFAULT_SETTINGS, ...data?.settings };
          emit();
        }),
      ];
      return () => unsubs.forEach((u) => u());
    },
    upsertMed: (med) => setDoc(doc(meds, med.id), strip(med)),
    deleteMed: (id) => deleteDoc(doc(meds, id)),
    async writeItems(upserts, deletes = []) {
      const batch = writeBatch(db);
      for (const it of upserts) batch.set(doc(items, it.id), strip(it));
      for (const id of deletes) batch.delete(doc(items, id));
      await batch.commit();
    },
    setLog: (log) => setDoc(doc(logs, log.id), strip(log)),
    deleteLog: (id) => deleteDoc(doc(logs, id)),
    saveSettings: (settings) => setDoc(root, { settings }, { merge: true }),
  };
}

/** Firestore rejects undefined fields. */
function strip<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
