"use client";

import type { User } from "firebase/auth";
import { collection, getDocs, getFirestore } from "firebase/firestore";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountInfo, setPrimary, type AccountInfo } from "@/lib/account";
import { firebaseApp } from "@/lib/firebase";

interface Family {
  key: string;
  meds: string[];
  items: number;
}

/** When an account has more than one family, pick the one all its devices open. */
export function AccountFamilies({ user, current }: { user: User; current: string }) {
  const router = useRouter();
  const [info, setInfo] = useState<AccountInfo | null>(null);
  const [families, setFamilies] = useState<Family[]>([]);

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
            meds: m.docs.filter((d) => !d.get("archived")).map((d) => d.get("name") as string),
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
        יש בחשבון {families.length} משפחות. בוחרים את זו שכל המכשירים יפתחו:
      </p>
      <div className="space-y-2">
        {families.map((f) => {
          const on = info.primary === f.key;
          return (
            <button
              key={f.key}
              onClick={async () => {
                await setPrimary(user, f.key);
                localStorage.setItem("pillpal:last-household", f.key);
                setInfo({ ...info, primary: f.key });
                if (f.key !== current) router.replace(`/h/${f.key}/settings`);
              }}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start ${on ? "bg-[#e0eeff]" : "bg-canvas"}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">
                  {f.meds.length ? f.meds.join(", ") : "בלי תרופות"}
                </span>
                <span className="block text-xs text-muted" dir="ltr">
                  …{f.key.slice(-6)} {f.key === current ? "(הפתוחה עכשיו)" : ""}
                </span>
              </span>
              {on && <Check size={18} className="text-accent" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
