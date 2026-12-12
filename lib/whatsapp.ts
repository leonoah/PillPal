/**
 * WhatsApp messages from the family's own number, through GREEN-API
 * (a WhatsApp Web "linked device" session they host; https://green-api.com).
 * Server-only: needs GREEN_API_INSTANCE and GREEN_API_TOKEN.
 */

export function whatsappConfigured(): boolean {
  return Boolean(process.env.GREEN_API_INSTANCE && process.env.GREEN_API_TOKEN);
}

/** "050-123 4567" / "+972 50..." / "97250..." -> "972501234567@c.us" */
export function chatId(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = `972${d.slice(1)}`;
  if (d.length < 10 || d.length > 15) return null;
  return `${d}@c.us`;
}

export async function sendWhatsApp(phone: string, message: string): Promise<{ ok: boolean; error?: string }> {
  const id = process.env.GREEN_API_INSTANCE;
  const token = process.env.GREEN_API_TOKEN;
  const base = (process.env.GREEN_API_URL || "https://api.green-api.com").replace(/\/$/, "");
  const chat = chatId(phone);
  if (!id || !token) return { ok: false, error: "not-configured" };
  if (!chat) return { ok: false, error: "bad-number" };
  try {
    const res = await fetch(`${base}/waInstance${id}/sendMessage/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId: chat, message }),
    });
    if (!res.ok) return { ok: false, error: `http-${res.status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
