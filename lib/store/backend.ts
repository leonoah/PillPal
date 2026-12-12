import type { CareEvent, DoseLog, HouseholdData, Medication, PlanItem, Settings } from "../types";

export interface Backend {
  readonly kind: "local" | "firestore";
  subscribe(listener: (data: HouseholdData) => void): () => void;
  upsertMed(med: Medication): Promise<void>;
  deleteMed(id: string): Promise<void>;
  /** Writes and deletes are applied together, so a week edit is all or nothing. */
  writeItems(upserts: PlanItem[], deletes?: string[]): Promise<void>;
  setLog(log: DoseLog): Promise<void>;
  deleteLog(id: string): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  upsertEvent(ev: CareEvent): Promise<void>;
  deleteEvent(id: string): Promise<void>;
  /** Copies everything (including all history) to a new household key, then empties this one. */
  moveTo(newKey: string): Promise<void>;
}
