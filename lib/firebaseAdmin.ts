import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

function app() {
  if (getApps().length) return getApp();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
  return initializeApp({ credential: cert(JSON.parse(raw)) });
}

export const adminDb = () => getFirestore(app());
export const adminMessaging = () => getMessaging(app());

/**
 * The signed-in Google user behind a Firebase ID token, or null.
 * Checked with Google's Identity Toolkit instead of firebase-admin/auth: that module pulls in
 * jwks-rsa, which require()s the ESM-only jose and crashes on Vercel (and took the cron down with it).
 */
export async function verifyUser(idToken: string | null | undefined): Promise<{ uid: string; email: string | null } | null> {
  const key = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!idToken || !key) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { users?: { localId: string; email?: string; emailVerified?: boolean }[] };
    const u = json.users?.[0];
    if (!u) return null;
    return { uid: u.localId, email: u.emailVerified && u.email ? u.email.toLowerCase() : null };
  } catch {
    return null;
  }
}
