"use client";

import type { User } from "firebase/auth";
import { collection, getDocs, getFirestore } from "firebase/firestore";
import { Check, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  accountInfo,
  deleteHousehold,
  setPrimary,
  type AccountInfo,
} from "@/lib/account";
import { firebaseApp } from "@/lib/firebase";

interface Family {
  key: string;
  meds: string[];
  items: number;
}

/** When an account has more than one family, pick the one all its devices open. */
export function AccountFamilies({
  user,
  current,
}: {
  user: User;
  current: string;
}) {
  const router = useRouter();
  const [info, setInfo] = useState<AccountInfo | null>(null);
  const [families, setFamilies] = useState<Family[]>([]);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const i = await accountInfo(user.uid);
      const db = getFirestore(firebaseApp());
      const fams = await Promise.all(
        i.households.map(async (key) => {
          const [m, it] = await Promise.all([
            getDocs(collection(db, "households", key, "meds")),
            getDocs(collection(db, "households", key, "items")),
          ]);
          return {
            key,
            meds: m.docs
              .filter((d) => !d.get("archived"))
              .map((d) => d.get("name") as string),
            items: it.size,
          };
        }),
      );
      if (live) {
        setInfo(i);
        setFamilies(fams);
      }
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [user.uid, current]);

  if (!info || families.length < 2) return null;
  return (
    <div className="p-4">
      <p className="mb-3 text-[15px] text-muted">
        יש בחשבון {families.length} משפחות. בוחרים את זו שכל המכשירים יפתחו.
        משפחה מיותרת אפשר למחוק בפח.
      </p>
      <div className="space-y-2">
        {families.map((f) => {
          const on = info.primary === f.key;
          const deletable = !on && f.key !== current;
          const label = f.meds.length ? f.meds.join(", ") : "בלי תרופות";
          return (
            <div key={f.key}>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    await setPrimary(user, f.key);
                    localStorage.setItem("pillpal:last-household", f.key);
                    setInfo({ ...info, primary: f.key });
                    if (f.key !== current)
                      router.replace(`/h/${f.key}/settings`);
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start ${on ? "bg-[#ece8fb]" : "bg-canvas"}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">
                      {label}
                    </span>
                    <span className="block text-xs text-muted" dir="ltr">
                      …{f.key.slice(-6)}{" "}
                      {f.key === current ? "(הפתוחה עכשיו)" : ""}
                    </span>
                  </span>
                  {on && <Check size={18} className="text-accent" />}
                </button>
                {deletable && (
                  <button
                    onClick={() =>
                      setConfirmKey(confirmKey === f.key ? null : f.key)
                    }
                    aria-label="מחיקת המשפחה"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-canvas text-[#d9534f]"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
              {confirmKey === f.key && (
                <div className="mt-2 rounded-2xl bg-[#fff0f0] p-3 text-sm">
                  <p className="mb-2">
                    למחוק את המשפחה <b>{label}</b>? התרופות, התכנון, ההיסטוריה
                    והבדיקות שלה יימחקו לגמרי, והקישור שלה יפסיק לעבוד. אי אפשר
                    לשחזר.
                  </p>
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      className="btn h-9 flex-1 bg-[#d9534f] text-white"
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await deleteHousehold(user, f.key);
                          setFamilies((all) =>
                            all.filter((x) => x.key !== f.key),
                          );
                          setInfo({
                            ...info,
                            households: info.households.filter(
                              (k) => k !== f.key,
                            ),
                          });
                          setConfirmKey(null);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Trash2 size={15} /> {busy ? "מוחק…" : "למחוק לגמרי"}
                    </button>
                    <button
                      className="btn btn-quiet h-9 flex-1"
                      onClick={() => setConfirmKey(null)}
                    >
                      ביטול
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
