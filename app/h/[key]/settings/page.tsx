"use client";

import { Check, Cloud, HardDrive, Link2, MessageCircle, Plus, Share2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Loading } from "@/components/Loading";
import { useDeviceName, useStore } from "@/lib/store";
import type { Settings } from "@/lib/types";

export default function SettingsPage() {
  const { data, householdKey, backendKind, saveSettings } = useStore();
  const [me, setMe] = useDeviceName();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");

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
      <h1 className="mb-6 text-[34px] font-extrabold tracking-tight">הגדרות</h1>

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
          <p className="mb-3 flex items-start gap-2 text-[15px] text-muted">
            <MessageCircle size={18} className="mt-0.5 shrink-0" />
            המספרים שיקבלו תזכורות. השליחה עצמה תחובר בשלב הבא.
          </p>
          <ul className="mb-3 space-y-2">
            {draft.whatsappNumbers.map((n) => (
              <li key={n} className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2" dir="ltr">
                <span>{n}</span>
                <button
                  aria-label="הסרה"
                  onClick={() => setDraft({ ...draft, whatsappNumbers: draft.whatsappNumbers.filter((x) => x !== n) })}
                >
                  <Trash2 size={17} className="text-[#d70015]" />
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
