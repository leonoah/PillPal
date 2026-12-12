"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Undo2 } from "lucide-react";

interface Result {
  status?: "marked" | "already" | "undone";
  error?: string;
  med?: string;
  dose?: string;
  time?: string;
  childName?: string;
  by?: string;
}

/** Opened from the WhatsApp reminder: marks the dose on load (one tap), with an undo. */
export function MarkDose({ householdKey, dose }: { householdKey: string; dose: string }) {
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    try {
      const r = await fetch("/api/mark", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: householdKey, dose }),
      });
      const json = (await r.json().catch(() => ({ error: "network" }))) as Result;
      setRes((prev) => ({ ...prev, ...json }));
    } catch {
      setRes((prev) => ({ ...prev, error: "network" }));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void call("POST");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const what = res?.med ? `${res.med}${res.dose ? ` · ${res.dose}` : ""}` : "";
  let icon = <Loader2 size={44} className="animate-spin text-muted" />;
  let title = "מסמנים…";
  let sub = "";
  if (res?.error) {
    icon = <span className="text-4xl">😕</span>;
    title = res.error === "not-found" ? "המנה הזו כבר לא בתכנון" : res.error === "network" ? "אין חיבור" : "הקישור לא תקין";
    sub = res.error === "network" ? "נסו שוב בעוד רגע." : "אפשר לסמן ישירות באפליקציה.";
  } else if (res?.status === "marked" || res?.status === "already") {
    icon = (
      <span className="grid h-24 w-24 place-items-center rounded-full bg-[#34c759] text-white shadow-lg">
        <Check size={56} strokeWidth={3} />
      </span>
    );
    title = res.status === "marked" ? `כל הכבוד ${res.childName ?? ""}!` : "כבר סומן";
    sub = res.status === "marked" ? `${what} סומנה שנלקחה${res.time ? ` (${res.time})` : ""}` : `${what}${res.by ? ` · סימן/ה: ${res.by}` : ""}`;
  } else if (res?.status === "undone") {
    icon = <span className="text-4xl">↩️</span>;
    title = "הסימון בוטל";
    sub = what;
  }

  return (
    <main dir="rtl" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      {icon}
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {sub ? <p className="text-lg text-muted">{sub}</p> : null}
      <div className="mt-4 flex flex-col items-center gap-3">
        {res?.status === "marked" ? (
          <button
            onClick={() => call("DELETE")}
            disabled={busy}
            className="flex items-center gap-2 rounded-full px-4 py-2 text-muted active:opacity-60"
          >
            <Undo2 size={18} /> לא נכון? ביטול
          </button>
        ) : null}
        {res?.status === "undone" ? (
          <button
            onClick={() => call("POST")}
            disabled={busy}
            className="rounded-full bg-[#34c759] px-6 py-3 font-semibold text-white active:opacity-80"
          >
            לסמן שוב
          </button>
        ) : null}
        <Link href={`/h/${householdKey}`} className="rounded-full bg-black/5 px-6 py-3 font-semibold">
          לאפליקציה
        </Link>
      </div>
    </main>
  );
}
