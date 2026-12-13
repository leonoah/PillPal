"use client";

import { Bell, Check, Cloud, HardDrive, History, Link2, Loader2, MessageCircle, Plus, RefreshCw, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountFamilies } from "@/components/AccountFamilies";
import { GoogleMark } from "@/components/GoogleMark";
import { WhatsAppConnect } from "@/components/WhatsAppConnect";
import { Loading } from "@/components/Loading";
import { moveHousehold, signInWithGoogle, signOut, useAccount } from "@/lib/account";
import { enablePush, pushState, type PushState } from "@/lib/push";
import { useDeviceName, useStore } from "@/lib/store";
import type { Settings } from "@/lib/types";

export default function SettingsPage() {
  const { data, householdKey, backendKind, saveSettings, rotateLink } = useStore();
  const router = useRouter();
  const [rotate, setRotate] = useState<"idle" | "confirm" | "busy">("idle");
  const [me, setMe] = useDeviceName();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  const [push, setPush] = useState<PushState | "busy" | null>(null);
  const account = useAccount();
  const [authError, setAuthError] = useState("");
  const [wa, setWa] = useState<string>("");
  useEffect(() => {
    pushState().then(setPush).catch(() => setPush("unsupported"));
  }, []);

  useEffect(() => {
    if (data && !draft) setDraft(data.settings);
  }, [data, draft]);
  useEffect(() => setLink(`${window.location.origin}/h/${householdKey}`), [householdKey]);

  if (!data || !draft) return <Loading />;
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.settings);

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "PillPal", url: link });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="px-5 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <h1 className="mb-6 text-[34px] font-black">הגדרות</h1>

      <Group title="שיתוף">
        <div className="p-4">
          <p className="mb-3 text-[15px] text-muted">
            כל מי שיש לו את הלינק יכול לראות ולסמן מנות, בלי סיסמה. לשלוח רק לבני המשפחה.
          </p>
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-canvas px-3 py-2.5 text-sm" dir="ltr">
            <Link2 size={16} className="shrink-0 text-muted" />
            <span className="truncate">{link}</span>
          </div>
          <button className="btn btn-primary h-12 w-full" onClick={share}>
            {copied ? <Check size={18} /> : <Share2 size={18} />} {copied ? "הלינק הועתק" : "שליחת הלינק"}
          </button>
          {rotate === "idle" && (
            <button className="mt-2 w-full py-2 text-[15px] font-medium text-accent" onClick={() => setRotate("confirm")}>
              <RefreshCw size={15} className="me-1 inline" /> החלפת הלינק
            </button>
          )}
          {rotate !== "idle" && (
            <div className="mt-3 rounded-2xl bg-[#f8e6cf] p-3 text-[15px]">
              <p className="mb-3">
                הלינק הנוכחי יפסיק לעבוד אצל כולם, וכל הנתונים יעברו ללינק חדש. צריך לשלוח אותו שוב לבני הבית.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn btn-quiet h-11" disabled={rotate === "busy"} onClick={() => setRotate("idle")}>
                  ביטול
                </button>
                <button
                  className="btn h-11 bg-late text-white"
                  disabled={rotate === "busy"}
                  onClick={async () => {
                    setRotate("busy");
                    const key = await rotateLink();
                    if (account.user) await moveHousehold(account.user, householdKey, key).catch(() => {});
                    router.replace(`/h/${key}/settings`);
                  }}
                >
                  {rotate === "busy" ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />} להחליף
                </button>
              </div>
            </div>
          )}
        </div>
      </Group>

      {account.enabled && account.ready && (
        <Group title="חשבון">
          {account.user ? (
            <div className="flex items-center gap-3 p-4">
              <GoogleMark />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-semibold">{account.user.displayName ?? account.user.email}</div>
                <div className="truncate text-sm text-muted" dir="ltr">{account.user.email}</div>
              </div>
              <button className="btn btn-quiet h-9 px-3 text-sm" onClick={() => signOut()}>
                יציאה
              </button>
            </div>
          ) : null}
          {account.user && <AccountFamilies user={account.user} current={householdKey} />}
          {account.user ? null : (
            <div className="p-4">
              <p className="mb-3 text-[15px] text-muted">
                אחרי כניסה, המשפחה נשמרת בחשבון, ובכל טלפון או אייקון חדש מספיק להיכנס עם Google. במסך של {data?.settings.childName ?? "הילד/ה"} ממשיכים עם הלינק.
              </p>
              <button
                className="btn h-12 w-full bg-canvas"
                onClick={async () => {
                  setAuthError("");
                  try {
                    await signInWithGoogle();
                  } catch {
                    setAuthError("הכניסה לא הצליחה. אפשר לנסות שוב.");
                  }
                }}
              >
                <GoogleMark /> כניסה עם Google
              </button>
              {authError && <p className="mt-2 text-sm text-[#b23a2a]">{authError}</p>}
            </div>
          )}
        </Group>
      )}

      <Link href={`/h/${householdKey}/history`} className="card mb-6 flex items-center gap-3 p-4">
        <History size={20} className="text-accent" />
        <span className="flex-1 text-[16px]">היסטוריה וייצוא PDF</span>
      </Link>

      <Group title="תזכורות בטלפון הזה">
        <div className="p-4 text-[15px]">
          {push === "on" && (
            <p className="flex items-center gap-2 font-medium text-[#2f7d4f]">
              <Check size={18} /> הטלפון הזה מקבל תזכורות
            </p>
          )}
          {(push === "off" || push === "busy") && (
            <>
              <p className="mb-3 text-muted">
                תזכורת בשעת המנה, תזכורת חוזרת כל רבע שעה, והתראה אחרי {draft.parentAlertMinutes} דקות אם לא סומן.
              </p>
              <button
                className="btn btn-primary h-12 w-full"
                disabled={push === "busy"}
                onClick={async () => {
                  setPush("busy");
                  try {
                    setPush(await enablePush(householdKey, me));
                  } catch (e) {
                    console.error(e);
                    setPush("off");
                  }
                }}
              >
                {push === "busy" ? <Loader2 size={18} className="animate-spin" /> : <Bell size={18} />} הפעלת תזכורות
              </button>
            </>
          )}
          {push === "needs-install" && (
            <p className="text-muted">
              באייפון תזכורות עובדות רק מהאפליקציה שעל מסך הבית: בספארי לוחצים על כפתור השיתוף, ואז &quot;הוספה למסך
              הבית&quot;, ופותחים משם.
            </p>
          )}
          {push === "denied" && <p className="text-muted">ההתראות חסומות לאתר הזה. אפשר לאשר אותן בהגדרות הדפדפן.</p>}
          {push === "unsupported" && <p className="text-muted">התזכורות עוד לא מחוברות, או שהדפדפן הזה לא תומך בהן.</p>}
        </div>
      </Group>

      <Group title="המכשיר הזה">
        <Field label="מי משתמש במכשיר?">
          <input
            value={me}
            onChange={(e) => setMe(e.target.value)}
            placeholder="אמא / אבא"
            className="h-10 w-36 rounded-xl bg-canvas px-3 text-end outline-none"
          />
        </Field>
      </Group>

      <Group title="כללי">
        <Field label="שם הילדה">
          <input
            value={draft.childName}
            onChange={(e) => setDraft({ ...draft, childName: e.target.value })}
            className="h-10 w-36 rounded-xl bg-canvas px-3 text-end outline-none"
          />
        </Field>
        <Field label="אפשר לתת באיחור עד">
          <span className="font-semibold">{draft.lateWindowHours} שעות</span>
        </Field>
        <Field label="הודעה להורים אחרי">
          <span className="font-semibold">{draft.parentAlertMinutes} דקות בלי סימון</span>
        </Field>
      </Group>

      <Group title="וואטסאפ">
        <div className="p-4">
          <WhatsAppConnect householdKey={householdKey} />
          <p className="mb-3 flex items-start gap-2 text-[15px] text-muted">
            <MessageCircle size={18} className="mt-0.5 shrink-0" />
            המספרים שיקבלו הודעה מהמספר שלך כשמנה לא סומנה אחרי {draft.parentAlertMinutes} דקות.
          </p>
          <ul className="mb-3 space-y-2">
            {draft.whatsappNumbers.map((n) => (
              <li key={n} className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2" dir="ltr">
                <span>{n}</span>
                <button
                  aria-label="הסרה"
                  onClick={() => setDraft({ ...draft, whatsappNumbers: draft.whatsappNumbers.filter((x) => x !== n) })}
                >
                  <Trash2 size={17} className="text-[#b23a2a]" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="050-1234567"
              className="h-11 flex-1 rounded-xl bg-canvas px-3 outline-none"
            />
            <button
              className="btn btn-quiet h-11 px-4 disabled:opacity-40"
              disabled={phone.replace(/\D/g, "").length < 9}
              onClick={() => {
                setDraft({ ...draft, whatsappNumbers: [...new Set([...draft.whatsappNumbers, phone.trim()])] });
                setPhone("");
              }}
            >
              <Plus size={18} /> הוספה
            </button>
          </div>
          <label className="mt-4 flex items-center justify-between gap-3 text-[15px]">
            <span>לשלוח גם בזמן של כל מנה</span>
            <input
              type="checkbox"
              className="h-5 w-5 accent-[var(--color-accent)]"
              checked={!!draft.whatsappEveryDose}
              onChange={(e) => setDraft({ ...draft, whatsappEveryDose: e.target.checked })}
            />
          </label>
          {data.settings.whatsappNumbers.length > 0 && (
            <button
              className="btn btn-quiet mt-3 h-11 w-full disabled:opacity-40"
              disabled={wa === "busy"}
              onClick={async () => {
                setWa("busy");
                const res = await fetch("/api/whatsapp/test", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ key: householdKey }),
                }).catch(() => null);
                const body = (await res?.json().catch(() => null)) as { results?: { ok: boolean; error?: string }[]; error?: string } | null;
                if (!res || !body) setWa("נכשל: אין חיבור");
                else if (body.error === "not-configured") setWa("שרת הוואטסאפ עוד לא הוקם");
                else if (body.error === "no-sender") setWa("קודם מחברים וואטסאפ של אחד ההורים, למעלה");
                else if (body.results) {
                  const ok = body.results.filter((r) => r.ok).length;
                  const err = body.results.find((r) => !r.ok)?.error ?? "";
                  setWa(
                    ok === body.results.length
                      ? "נשלח ✓"
                      : err === "not-connected" || err === "unreachable"
                        ? "הוואטסאפ לא מחובר כרגע"
                        : `נשלחו ${ok} מתוך ${body.results.length}`,
                  );
                } else setWa("נכשל");
              }}
            >
              {wa === "busy" ? <Loader2 size={18} className="animate-spin" /> : <MessageCircle size={18} />} שליחת הודעת בדיקה
            </button>
          )}
          {wa && wa !== "busy" && <p className="mt-2 text-center text-sm text-muted">{wa}</p>}
        </div>
      </Group>

      <Group title="אחסון">
        <div className="flex items-center gap-3 p-4 text-[15px]">
          {backendKind === "firestore" ? (
            <>
              <Cloud size={20} className="text-accent" /> מסונכרן ב־Firebase בין כל המכשירים
            </>
          ) : (
            <>
              <HardDrive size={20} className="text-late" /> מצב הדגמה: הנתונים נשמרים רק בדפדפן הזה
            </>
          )}
        </div>
      </Group>

      {dirty && (
        <div className="pb-safe sticky bottom-24 pt-2">
          <button className="btn btn-primary h-14 w-full text-lg shadow-lg" onClick={() => saveSettings(draft)}>
            <Check size={20} /> שמירת השינויים
          </button>
        </div>
      )}
    </main>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 px-1 text-sm font-semibold text-muted">{title}</h2>
      <div className="card divide-y divide-line/70 overflow-hidden">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 text-[16px]">
      <span>{label}</span>
      {children}
    </div>
  );
}
