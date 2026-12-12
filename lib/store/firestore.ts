import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, onSnapshot, query, setDoc, where,
  writeBatch, type DocumentReference, type DocumentData, type Firestore,
} from "firebase/firestore";
import { firebaseApp } from "../firebase";
import { dateKey, addDays } from "../schedule";
import { DEFAULT_SETTINGS, type CareEvent, type DoseLog, type HouseholdData, type Medication, type PlanItem, type Settings } from "../types";
import type { Backend } from "./backend";

/** How far back the live view (and the history screen) loads dose logs. */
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
  const events = collection(root, "events");

  return {
    kind: "firestore",
    subscribe(listener) {
      const state: Partial<HouseholdData> = {};
      const emit = () => {
        if (state.meds && state.items && state.logs && state.events && state.settings) {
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
        onSnapshot(events, (s) => { state.events = s.docs.map((d) => d.data() as CareEvent); emit(); }),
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
    upsertEvent: (ev) => setDoc(doc(events, ev.id), strip(ev)),
    deleteEvent: (id) => deleteDoc(doc(events, id)),
    async moveTo(newKey) {
      const target = doc(db, "households", newKey);
      const writes: [DocumentReference, DocumentData][] = [];
      const deletes: DocumentReference[] = [];
      const rootSnap = await getDoc(root);
      writes.push([target, rootSnap.data() ?? {}]);
      for (const name of ["meds", "items", "logs", "events"]) {
        const snap = await getDocs(collection(root, name));
        for (const d of snap.docs) {
          writes.push([doc(collection(target, name), d.id), d.data()]);
          deletes.push(d.ref);
        }
      }
      // Copy first, delete only after every copy is committed, so a failure loses nothing.
      for (let i = 0; i < writes.length; i += 400) {
        const batch = writeBatch(db);
        for (const [ref, data] of writes.slice(i, i + 400)) batch.set(ref, data);
        await batch.commit();
      }
      for (let i = 0; i < deletes.length; i += 400) {
        const batch = writeBatch(db);
        for (const ref of deletes.slice(i, i + 400)) batch.delete(ref);
        await batch.commit();
      }
      await setDoc(root, {});
    },
  };
}

/** Firestore rejects undefined fields. */
function strip<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
