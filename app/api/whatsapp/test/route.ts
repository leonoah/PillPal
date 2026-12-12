import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { sendWhatsApp, whatsappConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Sends a test message to the numbers saved in a household's settings.
 * Only numbers stored in that household are used, so the link holder can't message anyone else.
 */
export async function POST(req: NextRequest) {
  if (!whatsappConfigured()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const { key } = (await req.json().catch(() => ({}))) as { key?: string };
  if (!key || key.length < 20) return NextResponse.json({ error: "bad-key" }, { status: 400 });
  const root = await adminDb().collection("households").doc(key).get();
  const numbers = (root.get("settings.whatsappNumbers") as string[] | undefined) ?? [];
  if (!numbers.length) return NextResponse.json({ error: "no-numbers" }, { status: 400 });
  const link = `${req.nextUrl.origin}/h/${key}`;
  const results = [];
  for (const n of numbers) {
    results.push({ number: n, ...(await sendWhatsApp(n, `✅ PillPal מחובר. מכאן יגיעו התזכורות על התרופות.\n${link}`)) });
  }
  return NextResponse.json({ results });
}
