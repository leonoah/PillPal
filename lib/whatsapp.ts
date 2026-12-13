/**
 * WhatsApp messages through PillPal's WhatsApp server (whatsapp-server/). Every signed-in parent links
 * their own WhatsApp there (a QR in Settings); a family's reminders go out from the WhatsApp of the
 * parent who connected it for that family. Server-only.
 *   WA_SERVER_URL    https address of that server
 *   WA_SERVER_TOKEN  its ACCESS_TOKEN
 *   WHATSAPP_ADMINS  optional: Google accounts that keep using the original single "default" session
 */
import type { Firestore } from "firebase-admin/firestore";

export function whatsappConfigured(): boolean {
  return Boolean(process.env.WA_SERVER_URL && process.env.WA_SERVER_TOKEN);
}

const admins = () =>
  (process.env.WHATSAPP_ADMINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** The WhatsApp session that belongs to a signed-in user. */
export function senderIdFor(user: { uid: string; email: string | null }): string {
  return user.email && admins().includes(user.email) ? "default" : user.uid;
}

/** "050-123 4567" / "+972 50..." / "97250..." -> "972501234567@c.us" */
export function chatId(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = `972${d.slice(1)}`;
  if (d.length < 10 || d.length > 15) return null;
  return `${d}@c.us`;
}

/** Calls the WhatsApp server. */
export async function waServer(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  const base = process.env.WA_SERVER_URL!.replace(/\/$/, "");
  return fetch(`${base}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.WA_SERVER_TOKEN}` },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
}

/**
 * Which WhatsApp sends a family's reminders. Kept in waSenders/{key}, which only the server can write
 * (see firestore.rules), so someone with a family link can't point it at another person's WhatsApp.
 * Families of WHATSAPP_ADMINS accounts that never chose fall back to the original "default" session.
 */
export async function householdSender(db: Firestore, key: string): Promise<string | null> {
  const doc = await db.collection("waSenders").doc(key).get();
  const sender = doc.get("sender") as string | undefined;
  if (sender) return sender;
  const list = admins();
  if (!list.length) return null;
  const owners = await db.collection("users").where("email", "in", list.slice(0, 30)).get();
  return owners.docs.some((u) => ((u.get("households") as string[] | undefined) ?? []).includes(key)) ? "default" : null;
}

export async function sendWhatsApp(
  sender: string | null,
  phone: string,
  message: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappConfigured()) return { ok: false, error: "not-configured" };
  if (!sender) return { ok: false, error: "no-sender" };
  const to = chatId(phone);
  if (!to) return { ok: false, error: "bad-number" };
  try {
    let res = await waServer(`/s/${encodeURIComponent(sender)}/send`, { method: "POST", body: { to, text: message } });
    // A WhatsApp server that wasn't updated yet only knows the single-number API.
    if (res.status === 404 && sender === "default") res = await waServer("/send", { method: "POST", body: { to, text: message } });
    if (res.ok) return { ok: true };
    return { ok: false, error: res.status === 409 ? "not-connected" : `http-${res.status}` };
  } catch {
    return { ok: false, error: "unreachable" };
  }
}
