"use client";

import { doc, getFirestore, setDoc } from "firebase/firestore";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { firebaseApp, firebaseConfigured } from "./firebase";

export type PushState = "unsupported" | "needs-install" | "off" | "on" | "denied";

const VAPID = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export async function pushState(): Promise<PushState> {
  if (!firebaseConfigured || !VAPID) return "unsupported";
  if (isIos() && !isStandalone()) return "needs-install";
  if (!("Notification" in window) || !(await isSupported())) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted" && localStorage.getItem("pillpal:push-token")) return "on";
  return "off";
}

/** Asks permission, registers this device and stores its token under the household. */
export async function enablePush(householdKey: string, deviceName: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(firebaseApp()), { vapidKey: VAPID, serviceWorkerRegistration: registration });
  const id = await tokenId(token);
  await setDoc(doc(getFirestore(firebaseApp()), "households", householdKey, "devices", id), {
    token,
    name: deviceName || "מכשיר",
    userAgent: navigator.userAgent.slice(0, 200),
    updatedAt: new Date().toISOString(),
  });
  localStorage.setItem("pillpal:push-token", id);
  return "on";
}

async function tokenId(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(hash)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
