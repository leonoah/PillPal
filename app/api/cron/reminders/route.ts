import { NextResponse, type NextRequest } from "next/server";
import { adminDb, adminMessaging } from "@/lib/firebaseAdmin";
import { dueReminders, israelClock } from "@/lib/reminders";
import { addDays, dateKey } from "@/lib/schedule";
import { DEFAULT_SETTINGS, type DoseLog, type HouseholdData, type Medication, type PlanItem } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Called every few minutes by an external scheduler (Vercel Hobby cron runs only once a day).
 * Sends push reminders for doses that are due and not yet marked.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? req.nextUrl.searchParams.get("key");
  if (!secret || given !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = adminDb();
  const { now } = israelClock();
  const today = dateKey(now);
  const devices = await db.collectionGroup("devices").get();
  const byHousehold = new Map<string, { id: string; token: string }[]>();
  for (const d of devices.docs) {
    const key = d.ref.parent.parent!.id;
    if (!byHousehold.has(key)) byHousehold.set(key, []);
    byHousehold.get(key)!.push({ id: d.id, token: d.get("token") });
  }

  let sentCount = 0;
  for (const [key, tokens] of byHousehold) {
    const root = db.collection("households").doc(key);
    const [rootSnap, meds, items, logs, notified] = await Promise.all([
      root.get(),
      root.collection("meds").get(),
      root.collection("items").get(),
      root.collection("logs").where("date", "==", today).get(),
      root.collection("notified").where("date", "==", today).get(),
    ]);
    const data: HouseholdData = {
      meds: meds.docs.map((d) => d.data() as Medication),
      items: items.docs.map((d) => d.data() as PlanItem),
      logs: logs.docs.map((d) => d.data() as DoseLog),
      settings: { ...DEFAULT_SETTINGS, ...(rootSnap.get("settings") ?? {}) },
    };
    const sent = Object.fromEntries(notified.docs.map((d) => [d.id, (d.get("stages") as number[]) ?? []]));
    const link = `${req.nextUrl.origin}/h/${key}`;

    for (const r of dueReminders(data, sent)) {
      const res = await adminMessaging().sendEachForMulticast({
        tokens: tokens.map((t) => t.token),
        data: { title: r.title, body: r.body, tag: r.doseKey, link, urgent: r.urgent ? "1" : "0" },
        webpush: { headers: { Urgency: "high", TTL: "1800" } },
      });
      sentCount += res.successCount;
      // Forget devices whose token is no longer valid (app removed, permission revoked).
      res.responses.forEach((x, i) => {
        const code = x.error?.code ?? "";
        if (code.includes("registration-token-not-registered") || code.includes("invalid-argument")) {
          void root.collection("devices").doc(tokens[i].id).delete();
        }
      });
      await root
        .collection("notified")
        .doc(r.doseKey)
        .set({ date: today, stages: [...(sent[r.doseKey] ?? []), r.stage], expires: dateKey(addDays(now, 7)) });
    }
  }
  return NextResponse.json({ households: byHousehold.size, sent: sentCount, at: now.toISOString() });
}
