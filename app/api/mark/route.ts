import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import type { DoseLog, Medication, PlanItem } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Marks one dose as given, from the link in a WhatsApp reminder.
 * POST only (the page calls it from the browser), so link previews never mark a dose.
 * Body: { key, dose } where dose is `${YYYY-MM-DD}_${itemId}`, the same id as the dose log.
 */
export async function POST(req: NextRequest) {
  const { key, dose } = (await req.json().catch(() => ({}))) as { key?: string; dose?: string };
  const m = /^(\d{4}-\d{2}-\d{2})_([\w-]{4,64})$/.exec(dose ?? "");
  if (!key || !/^[\w-]{8,64}$/.test(key) || !m) return NextResponse.json({ error: "bad-link" }, { status: 400 });
  const [, date, itemId] = m;

  const root = adminDb().collection("households").doc(key);
  const itemSnap = await root.collection("items").doc(itemId).get();
  if (!itemSnap.exists) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const item = itemSnap.data() as PlanItem;
  const [medSnap, rootSnap] = await Promise.all([root.collection("meds").doc(item.medId).get(), root.get()]);
  const med = medSnap.data() as Medication | undefined;
  const childName = (rootSnap.get("settings.childName") as string | undefined) ?? "עמית";
  const info = { med: med?.name ?? "", dose: item.dose, time: item.time, date, childName };

  const logRef = root.collection("logs").doc(dose!);
  const existing = await logRef.get();
  if (existing.exists) {
    const log = existing.data() as DoseLog;
    return NextResponse.json({ ...info, status: "already", by: log.by, at: log.at, logStatus: log.status });
  }
  const log: DoseLog = {
    id: dose!,
    date,
    itemId,
    medId: item.medId,
    status: "given",
    by: childName,
    at: new Date().toISOString(),
  };
  await logRef.set(log);
  return NextResponse.json({ ...info, status: "marked", at: log.at });
}

/** Undo, from the same page, in case the link was tapped by mistake. */
export async function DELETE(req: NextRequest) {
  const { key, dose } = (await req.json().catch(() => ({}))) as { key?: string; dose?: string };
  if (!key || !/^[\w-]{8,64}$/.test(key) || !/^\d{4}-\d{2}-\d{2}_[\w-]{4,64}$/.test(dose ?? "")) {
    return NextResponse.json({ error: "bad-link" }, { status: 400 });
  }
  await adminDb().collection("households").doc(key).collection("logs").doc(dose!).delete();
  return NextResponse.json({ status: "undone" });
}
