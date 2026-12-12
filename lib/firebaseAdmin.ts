import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { getAuth } from "firebase-admin/auth";

function app() {
  if (getApps().length) return getApp();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
  return initializeApp({ credential: cert(JSON.parse(raw)) });
}

export const adminDb = () => getFirestore(app());
export const adminMessaging = () => getMessaging(app());

/** The signed-in Google user behind a Firebase ID token, or null. */
export async function verifyUser(idToken: string | null | undefined): Promise<{ uid: string; email: string | null } | null> {
  if (!idToken) return null;
  try {
    const t = await getAuth(app()).verifyIdToken(idToken);
    return { uid: t.uid, email: t.email ?? null };
  } catch {
    return null;
  }
}
