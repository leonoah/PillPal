"use client";

import { Loader2, Pill } from "lucide-react";
import { accountHome, linkHousehold, signInWithGoogle, useAccount } from "@/lib/account";
import { GoogleMark } from "@/components/GoogleMark";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { newHouseholdKey } from "@/lib/id";

export default function Home() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [link, setLink] = useState("");
  const { user, ready, enabled } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const linkKey = link.match(/\/h\/([A-Za-z0-9_-]{8,})/)?.[1] ?? null;

  useEffect(() => {
    // The household shell sends a signed-in device on to the account's family, so the last one is fine here.
    const last = localStorage.getItem("pillpal:last-household");
    if (last) router.replace(`/h/${last}`);
    else setChecked(true);
  }, [router]);

  // Signed in (e.g. on a new phone or the home-screen app): go straight to the family.
  useEffect(() => {
    if (!checked || !user) return;
    let live = true;
    setBusy(true);
    accountHome(user.uid)
      .then((home) => {
        if (!live) return;
        if (home) router.replace(`/h/${home}`);
        else setBusy(false);
      })
      .catch(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [checked, user, router]);

  const start = async () => {
    const key = newHouseholdKey();
    if (user) await linkHousehold(user, key);
    router.push(`/h/${key}/plan`);
  };

  if (!checked || !ready || busy) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        {checked && <Loader2 className="animate-spin text-muted" />}
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-8 px-8 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-[30%] bg-white shadow-sm">
        <Pill size={48} className="text-[#007aff]" />
      </div>
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">PillPal</h1>
        <p className="mt-3 text-lg text-muted">התרופות של עמית, מתוכננות לכל השבוע.</p>
      </div>
      <button
        className="btn btn-primary h-14 w-full text-lg"
        onClick={start}
      >
        {user ? "יצירת משפחה חדשה" : "להתחיל"}
      </button>
      {enabled && !user && (
        <button
          className="btn h-14 w-full bg-white text-lg shadow-sm"
          onClick={async () => {
            setError("");
            try {
              await signInWithGoogle();
            } catch {
              setError("הכניסה עם Google לא הצליחה. אפשר לנסות שוב.");
            }
          }}
        >
          <GoogleMark /> כניסה עם Google
        </button>
      )}
      {user && <p className="-mt-4 text-sm text-muted">מחובר כ־{user.email}. עוד לא שויכה משפחה לחשבון.</p>}
      {error && <p className="-mt-4 text-sm text-[#d70015]">{error}</p>}
      <div className="w-full">
        <p className="mb-2 text-sm text-muted">יש לכם כבר לינק משפחתי? מדביקים אותו כאן:</p>
        <div className="flex gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…/h/…"
            dir="ltr"
            className="h-12 min-w-0 flex-1 rounded-2xl bg-white px-4 outline-none"
          />
          <button
            className="btn btn-quiet h-12 px-5 disabled:opacity-40"
            disabled={!linkKey}
            onClick={() => linkKey && router.push(`/h/${linkKey}`)}
          >
            פתיחה
          </button>
        </div>
      </div>
    </main>
  );
}
