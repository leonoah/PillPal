import { NextResponse, type NextRequest } from "next/server";
import { adminDb, verifyUser } from "@/lib/firebaseAdmin";
import { householdSender, senderIdFor, waServer, whatsappConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Each signed-in parent manages their own WhatsApp link (their own session on the WhatsApp server),
 * and can choose it as the sender for a family that belongs to their account.
 */
async function who(req: NextRequest) {
  if (!whatsappConfigured()) return { deny: NextResponse.json({ error: "not-configured" }, { status: 503 }) };
  const user = await verifyUser(req.headers.get("authorization")?.replace(/^Bearer /, ""));
  if (!user) return { deny: NextResponse.json({ error: "sign-in" }, { status: 401 }) };
  return { user, session: senderIdFor(user) };
}

/** True when the family is in this account (the account remembers the families it opened). */
async function ownsHousehold(uid: string, key: string): Promise<boolean> {
  if (!key || key.length < 20) return false;
  const doc = await adminDb().collection("users").doc(uid).get();
  return ((doc.get("households") as string[] | undefined) ?? []).includes(key);
}

async function useForHousehold(uid: string, email: string | null, session: string, key: string) {
  await adminDb().collection("waSenders").doc(key).set({ sender: session, uid, email, at: new Date().toISOString() });
}

export async function GET(req: NextRequest) {
  const { deny, user, session } = await who(req);
  if (deny) return deny;
  const key = req.nextUrl.searchParams.get("key") ?? "";
  try {
    const res = await waServer(`/s/${encodeURIComponent(session)}/status`);
    const state = (await res.json()) as { status?: string };
    let sender: string | null = null;
    if (key && (await ownsHousehold(user.uid, key))) {
      sender = await householdSender(adminDb(), key);
      // First WhatsApp linked for this family: it becomes the family's sender.
      if (!sender && state.status === "ready") {
        await useForHousehold(user.uid, user.email, session, key);
        sender = session;
      }
    }
    return NextResponse.json({ ...state, usedHere: sender === session, otherSender: !!sender && sender !== session }, { status: res.status });
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const { deny, user, session } = await who(req);
  if (deny) return deny;
  const { action, phone, key } = (await req.json().catch(() => ({}))) as { action?: string; phone?: string; key?: string };
  if (action === "use") {
    if (!key || !(await ownsHousehold(user.uid, key))) return NextResponse.json({ error: "not-yours" }, { status: 403 });
    await useForHousehold(user.uid, user.email, session, key);
    return NextResponse.json({ ok: true });
  }
  if (!["connect", "logout", "restart", "pair"].includes(action ?? "")) {
    return NextResponse.json({ error: "bad-action" }, { status: 400 });
  }
  try {
    const res = await waServer(`/s/${encodeURIComponent(session)}/${action}`, {
      method: "POST",
      body: action === "pair" ? { phone } : {},
    });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
