"use client";

import { Pill } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { newHouseholdKey } from "@/lib/id";

export default function Home() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const last = localStorage.getItem("pillpal:last-household");
    if (last) router.replace(`/h/${last}`);
    else setChecked(true);
  }, [router]);

  if (!checked) return null;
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
        onClick={() => router.push(`/h/${newHouseholdKey()}/plan`)}
      >
        להתחיל
      </button>
      <p className="text-sm text-muted">
        יש לך כבר לינק? פשוט לפתוח אותו בטלפון. כל מי שיש לו את הלינק יכול לראות ולסמן.
      </p>
    </main>
  );
}
