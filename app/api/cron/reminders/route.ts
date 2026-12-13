import { NextResponse, type NextRequest } from "next/server";
import { adminDb, adminMessaging } from "@/lib/firebaseAdmin";
import { dueReminders, israelClock, whatsappText } from "@/lib/reminders";
import { addDays, dateKey } from "@/lib/schedule";
import { householdSender, sendWhatsApp, whatsappConfigured } from "@/lib/whatsapp";
import { DEFAULT_SETTINGS, type DoseLog, type HouseholdData, type Medication, type PlanItem } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Called every few minutes by an external scheduler (Vercel Hobby cron runs only once a day).
 * Sends push reminders for doses that are due and not yet marked, and WhatsApp messages
 * to the household's numbers when a dose is still unmarked (or at every dose, if chosen).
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

  // Households with WhatsApp numbers get checked even if no phone enabled push.
  if (whatsappConfigured()) {
    const roots = await db.collection("households").get();
    for (const r of roots.docs) {
      const numbers = (r.get("settings.whatsappNumbers") as string[] | undefined) ?? [];
      if (numbers.length && !byHousehold.has(r.id)) byHousehold.set(r.id, []);
    }
  }

  let sentCount = 0;
  let waCount = 0;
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
      events: [],
      settings: { ...DEFAULT_SETTINGS, ...(rootSnap.get("settings") ?? {}) },
    };
    const sent = Object.fromEntries(notified.docs.map((d) => [d.id, (d.get("stages") as number[]) ?? []]));
    const link = `${req.nextUrl.origin}/h/${key}`;
    let sender: string | null | undefined; // looked up once, only if this family has a WhatsApp reminder due

    for (const r of dueReminders(data, sent)) {
      const wantsWhatsApp =
        r.stage === data.settings.parentAlertMinutes || (r.stage === 0 && data.settings.whatsappEveryDose);
      if (wantsWhatsApp && whatsappConfigured() && data.settings.whatsappNumbers.length) {
        if (sender === undefined) sender = await householdSender(db, key);
        for (const phone of data.settings.whatsappNumbers) {
          const ok = await sendWhatsApp(
            sender,
            phone,
            whatsappText(r, data.settings.childName, `${req.nextUrl.origin}/v/${key}/${r.doseKey}`),
          );
          if (ok.ok) waCount++;
        }
      }
      if (!tokens.length) {
        await root
          .collection("notified")
          .doc(r.doseKey)
          .set({ date: today, stages: [...(sent[r.doseKey] ?? []), r.stage], expires: dateKey(addDays(now, 7)) });
        continue;
      }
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
  return NextResponse.json({ households: byHousehold.size, sent: sentCount, whatsapp: waCount, at: now.toISOString() });
}
