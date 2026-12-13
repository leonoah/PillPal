"use client";

import { Loader2, LogOut, RefreshCw, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "@/lib/account";

interface WaStatus {
  status?: "idle" | "full" | "starting" | "qr" | "authenticated" | "ready" | "disconnected" | "error";
  /** This family's reminders go out from this user's WhatsApp. */
  usedHere?: boolean;
  /** Another parent's WhatsApp sends this family's reminders. */
  otherSender?: boolean;
  qr?: string | null;
  me?: { name?: string; number?: string } | null;
  error?: string | null;
  pairingCode?: string | null;
}
type Problem = "not-configured" | "sign-in" | "unreachable" | null;

/**
 * Each parent links their own WhatsApp (QR or pairing code); reminders for this family then go out
 * from the WhatsApp of the parent who chose it for the family.
 */
export function WhatsAppConnect({ householdKey }: { householdKey: string }) {
  const { user, ready } = useAccount();
  const [s, setS] = useState<WaStatus | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const [usePhone, setUsePhone] = useState(false);

  const call = useCallback(
    async (method: "GET" | "POST", body?: unknown) => {
      const token = user ? await user.getIdToken() : "";
      const url = method === "GET" ? `/api/whatsapp/admin?key=${encodeURIComponent(householdKey)}` : "/api/whatsapp/admin";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify({ key: householdKey, ...(body as object) }) : undefined,
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as WaStatus & { error?: string };
      if (res.status === 503) setProblem("not-configured");
      else if (res.status === 401) setProblem("sign-in");
      else if (res.status === 502) setProblem("unreachable");
      else setProblem(null);
      return { ok: res.ok, json };
    },
    [user, householdKey],
  );

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setProblem("sign-in");
      return;
    }
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const { ok, json } = await call("GET").catch(() => ({ ok: false, json: {} as WaStatus }));
      if (!live) return;
      if (ok) setS(json);
      const calm = json.status === "ready" || json.status === "idle" || json.status === "full";
      timer = setTimeout(tick, ok && calm ? 15_000 : 3_000);
    };
    tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [ready, user, call]);

  const act = async (action: string, extra: Record<string, string> = {}) => {
    setBusy(true);
    await call("POST", { action, ...extra }).catch(() => {});
    if (action === "use") setS((x) => ({ ...x, usedHere: true, otherSender: false }));
    else if (action === "logout") setS({ status: "idle" });
    else setS((x) => ({ ...x, status: "starting", qr: null }));
    setBusy(false);
  };

  if (!ready) return null;
  const box = "mb-4 rounded-2xl bg-canvas p-4 text-[15px]";
  if (problem === "sign-in") return <p className={box}>כדי לחבר את הוואטסאפ צריך קודם להיכנס עם Google (בקבוצה "חשבון").</p>;
  if (problem === "not-configured") return <p className={box}>שרת הוואטסאפ עוד לא הוקם. ההוראות בקובץ README של הפרויקט.</p>;
  if (problem === "unreachable") return <p className={box}>שרת הוואטסאפ לא עונה. אם הוא כבוי, צריך להפעיל אותו מחדש.</p>;
  if (!s) {
    return (
      <div className={`${box} flex items-center gap-2 text-muted`}>
        <Loader2 size={18} className="animate-spin" /> בודק את החיבור…
      </div>
    );
  }

  if (s.status === "idle") {
    return (
      <div className={box}>
        <p className="mb-3">
          התזכורות יישלחו מהוואטסאפ שלך, אל המספרים שברשימה למטה. מחברים פעם אחת, כמו WhatsApp Web.
        </p>
        <button className="btn btn-primary h-11 w-full" disabled={busy} onClick={() => act("connect")}>
          <Smartphone size={18} /> חיבור הוואטסאפ שלי
        </button>
      </div>
    );
  }

  if (s.status === "full") {
    return <p className={box}>שרת הוואטסאפ מלא כרגע ולא יכול לחבר עוד חשבון. כדאי לנסות שוב מאוחר יותר.</p>;
  }

  if (s.status === "ready") {
    return (
      <div className={box}>
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-ok" />
          <span className="flex-1">
            הוואטסאפ שלך מחובר: <b>{s.me?.name}</b>{" "}
            <span dir="ltr" className="text-muted">
              +{s.me?.number}
            </span>
          </span>
          <button className="btn btn-quiet h-9 px-3 text-sm text-danger" disabled={busy} onClick={() => act("logout")}>
            <LogOut size={15} /> ניתוק
          </button>
        </div>
        {s.usedHere ? (
          <p className="mt-2 text-[14px] text-muted">התזכורות של המשפחה הזו נשלחות מהמספר הזה.</p>
        ) : (
          <div className="mt-3">
            {s.otherSender && (
              <p className="mb-2 text-[14px] text-muted">כרגע התזכורות של המשפחה נשלחות מהוואטסאפ של הורה אחר.</p>
            )}
            <button className="btn btn-quiet h-10 w-full text-[15px]" disabled={busy} onClick={() => act("use")}>
              לשלוח את התזכורות של המשפחה מהמספר שלי
            </button>
          </div>
        )}
      </div>
    );
  }

  if (s.status === "qr") {
    return (
      <div className={`${box} text-center`}>
        {s.pairingCode ? (
          <>
            <p className="mb-2">בוואטסאפ בטלפון מקלידים את הקוד:</p>
            <p className="mb-3 font-mono text-3xl font-bold tracking-[0.2em]" dir="ltr">
              {s.pairingCode}
            </p>
          </>
        ) : s.qr ? (
          <>
            <p className="mb-3">
              בוואטסאפ בטלפון: הגדרות › מכשירים מקושרים › קישור מכשיר, וסורקים:
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.qr} alt="QR לחיבור וואטסאפ" className="mx-auto mb-3 w-56 rounded-xl bg-paper p-2" />
          </>
        ) : null}
        {!usePhone ? (
          <button className="text-sm font-medium text-accent" onClick={() => setUsePhone(true)}>
            <Smartphone size={14} className="me-1 inline" /> הסורק בטלפון לא עובד? חיבור עם מספר טלפון
          </button>
        ) : (
          <div className="flex gap-2">
            <input
              dir="ltr"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="972501234567"
              className="h-11 min-w-0 flex-1 rounded-xl bg-paper px-3 outline-none"
            />
            <button
              className="btn btn-primary h-11 px-4 disabled:opacity-40"
              disabled={busy || phone.replace(/\D/g, "").length < 10}
              onClick={() => act("pair", { phone: phone.replace(/^0/, "972") })}
            >
              קבלת קוד
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`${box} flex items-center gap-3`}>
      {s.status === "error" || s.status === "disconnected" ? (
        <>
          <span className="flex-1 text-muted">החיבור לוואטסאפ נפל{s.error ? ` (${s.error})` : ""}.</span>
          <button className="btn btn-quiet h-9 px-3 text-sm" disabled={busy} onClick={() => act("restart")}>
            <RefreshCw size={15} /> לנסות שוב
          </button>
        </>
      ) : (
        <span className="flex items-center gap-2 text-muted">
          <Loader2 size={18} className="animate-spin" /> {s.status === "authenticated" ? "מתחבר…" : "מכין QR…"}
        </span>
      )}
    </div>
  );
}
