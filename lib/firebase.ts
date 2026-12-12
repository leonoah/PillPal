import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId);

/** On the real site, sign-in goes through our own domain (see the rewrite in next.config.ts). */
function authDomain(): string | undefined {
  if (typeof window === "undefined") return config.authDomain;
  const host = window.location.host;
  return /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? config.authDomain : host;
}

export function firebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp({ ...config, authDomain: authDomain() });
}
