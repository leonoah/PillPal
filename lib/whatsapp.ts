/**
 * WhatsApp messages from the family's own number, through PillPal's WhatsApp server
 * (whatsapp-server/, linked as an extra device with a QR in Settings). Server-only.
 *   WA_SERVER_URL    https address of that server
 *   WA_SERVER_TOKEN  its ACCESS_TOKEN
 */

export function whatsappConfigured(): boolean {
  return Boolean(process.env.WA_SERVER_URL && process.env.WA_SERVER_TOKEN);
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

export async function sendWhatsApp(phone: string, message: string): Promise<{ ok: boolean; error?: string }> {
  if (!whatsappConfigured()) return { ok: false, error: "not-configured" };
  const to = chatId(phone);
  if (!to) return { ok: false, error: "bad-number" };
  try {
    const res = await waServer("/send", { method: "POST", body: { to, text: message } });
    if (res.ok) return { ok: true };
    return { ok: false, error: res.status === 409 ? "not-connected" : `http-${res.status}` };
  } catch (e) {
    return { ok: false, error: "unreachable" };
  }
}
