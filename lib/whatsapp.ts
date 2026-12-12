/**
 * WhatsApp messages from the family's own number. Server-only.
 *
 * Preferred: the LeadsMng server (github.com/leonoah/LeadsMng), which already keeps a
 * whatsapp-web.js session of the same number running. Set LEADSMNG_URL and LEADSMNG_TOKEN
 * (its ACCESS_TOKEN). Fallback: GREEN-API (GREEN_API_INSTANCE / GREEN_API_TOKEN / GREEN_API_URL).
 */

function provider(): "leadsmng" | "green" | null {
  if (process.env.LEADSMNG_URL && process.env.LEADSMNG_TOKEN) return "leadsmng";
  if (process.env.GREEN_API_INSTANCE && process.env.GREEN_API_TOKEN) return "green";
  return null;
}

export function whatsappConfigured(): boolean {
  return provider() !== null;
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
  const chat = chatId(phone);
  const via = provider();
  if (!via) return { ok: false, error: "not-configured" };
  if (!chat) return { ok: false, error: "bad-number" };
  try {
    let res: Response;
    if (via === "leadsmng") {
      const base = process.env.LEADSMNG_URL!.replace(/\/$/, "");
      res = await fetch(`${base}/api/chats/${encodeURIComponent(chat)}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.LEADSMNG_TOKEN}` },
        body: JSON.stringify({ text: message }),
        signal: AbortSignal.timeout(20_000),
      });
    } else {
      const base = (process.env.GREEN_API_URL || "https://api.green-api.com").replace(/\/$/, "");
      res = await fetch(`${base}/waInstance${process.env.GREEN_API_INSTANCE}/sendMessage/${process.env.GREEN_API_TOKEN}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId: chat, message }),
        signal: AbortSignal.timeout(20_000),
      });
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return { ok: false, error: `${via}-http-${res.status}${detail ? `: ${detail.slice(0, 120)}` : ""}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
