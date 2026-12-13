import { NextResponse, type NextRequest } from "next/server";
import { verifyUser } from "@/lib/firebaseAdmin";
import { waServer, whatsappConfigured } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

/**
 * Connecting WhatsApp (the QR) is for the account owner only: whoever scans the QR decides which
 * number the reminders come from. Allowed: Google accounts listed in WHATSAPP_ADMINS (comma separated).
 */
async function allowed(req: NextRequest): Promise<NextResponse | null> {
  if (!whatsappConfigured()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const user = await verifyUser(req.headers.get("authorization")?.replace(/^Bearer /, ""));
  if (!user) return NextResponse.json({ error: "sign-in" }, { status: 401 });
  const admins = (process.env.WHATSAPP_ADMINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!admins.length || !user.email || !admins.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: "not-admin" }, { status: 403 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  const deny = await allowed(req);
  if (deny) return deny;
  try {
    const res = await waServer("/status");
    return NextResponse.json(await res.json(), { status: res.status });
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const deny = await allowed(req);
  if (deny) return deny;
  const { action, phone } = (await req.json().catch(() => ({}))) as { action?: string; phone?: string };
  if (!["logout", "restart", "pair"].includes(action ?? "")) return NextResponse.json({ error: "bad-action" }, { status: 400 });
  try {
    const res = await waServer(`/${action}`, { method: "POST", body: action === "pair" ? { phone } : {} });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch {
    return NextResponse.json({ error: "unreachable" }, { status: 502 });
  }
}
