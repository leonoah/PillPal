"use client";

import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut,
  type User,
} from "firebase/auth";
import {
  arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, getFirestore, setDoc, writeBatch,
} from "firebase/firestore";
import { useEffect, useState } from "react";
import { firebaseApp, firebaseConfigured } from "./firebase";

/**
 * Optional Google sign-in for parents. The household link still works without it (Amit's screen);
 * signing in only remembers which households belong to the account, under users/{uid}.
 */
export function useAccount(): { user: User | null; ready: boolean; enabled: boolean } {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);
  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(getAuth(firebaseApp()), (u) => {
      setUser(u);
      setReady(true);
    });
  }, []);
  return { user, ready, enabled: firebaseConfigured };
}

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getAuth(firebaseApp());
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    return (await signInWithPopup(auth, provider)).user;
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
    throw e;
  }
}

export function signOut(): Promise<void> {
  return fbSignOut(getAuth(firebaseApp()));
}

const userDoc = (uid: string) => doc(getFirestore(firebaseApp()), "users", uid);

export interface AccountInfo {
  households: string[];
  /** The family every device of this account opens. */
  primary: string | null;
}

export async function accountInfo(uid: string): Promise<AccountInfo> {
  const d = (await getDoc(userDoc(uid))).data();
  const households = (d?.households as string[] | undefined) ?? [];
  const primary = (d?.primary as string | undefined) ?? (households.length === 1 ? households[0] : null);
  return { households, primary };
}

/** The household to open for this account, if it has one. */
export async function accountHome(uid: string): Promise<string | null> {
  const { households, primary } = await accountInfo(uid);
  return primary ?? households.at(-1) ?? null;
}

/** Remembers a household in the account. The first one becomes the account's family. */
export async function linkHousehold(user: User, key: string): Promise<AccountInfo> {
  const info = await accountInfo(user.uid);
  const primary = info.primary ?? (info.households.length === 0 ? key : null);
  await setDoc(
    userDoc(user.uid),
    {
      households: arrayUnion(key),
      email: user.email ?? null,
      name: user.displayName ?? null,
      ...(primary ? { primary } : {}),
    },
    { merge: true },
  );
  return { households: [...new Set([...info.households, key])], primary };
}

export async function setPrimary(user: User, key: string): Promise<void> {
  await setDoc(userDoc(user.uid), { households: arrayUnion(key), primary: key }, { merge: true });
}

export async function moveHousehold(user: User, from: string, to: string): Promise<void> {
  const info = await accountInfo(user.uid);
  await setDoc(
    userDoc(user.uid),
    { households: arrayRemove(from), ...(info.primary === from ? { primary: to } : {}) },
    { merge: true },
  );
  await setDoc(userDoc(user.uid), { households: arrayUnion(to) }, { merge: true });
}

/**
 * Deletes a family for good: its meds, plan, history, appointments and devices, and removes it
 * from the account. The household document itself can't be deleted (rules), so it is emptied.
 */
export async function deleteHousehold(user: User, key: string): Promise<void> {
  const db = getFirestore(firebaseApp());
  const root = doc(db, "households", key);
  for (const name of ["meds", "items", "logs", "events", "devices"]) {
    const snap = await getDocs(collection(root, name));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      for (const d of snap.docs.slice(i, i + 400)) batch.delete(d.ref);
      await batch.commit();
    }
  }
  await setDoc(root, {});
  await setDoc(userDoc(user.uid), { households: arrayRemove(key) }, { merge: true });
  if (localStorage.getItem("pillpal:last-household") === key) localStorage.removeItem("pillpal:last-household");
}
