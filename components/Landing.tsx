"use client";

import {
  ArrowLeft, BellRing, CalendarDays, Check, ClipboardList, Clock, HeartHandshake, History, Link2, Loader2,
  LockKeyhole, MessageCircle, Search, Smile, Sparkles,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GoogleMark } from "@/components/GoogleMark";
import { accountHome, linkHousehold, signInWithGoogle, useAccount } from "@/lib/account";
import { firebaseConfigured } from "@/lib/firebase";
import { newHouseholdKey } from "@/lib/id";
import { firestoreBackend } from "@/lib/store/firestore";
import { localBackend } from "@/lib/store/local";
import { DEFAULT_SETTINGS } from "@/lib/types";

/**
 * The public front door. Returning devices go straight to their family; a signed-in account with a
 * family goes there too. Everyone else sees the landing page, signs in with Google, names who the
 * medicines are for, and lands in their own new, private family space.
 */
export function Landing() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const { user, ready, enabled } = useAccount();
  const [busy, setBusy] = useState(false);
  const [onboard, setOnboard] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // The household shell sends a signed-in device on to the account's family, so the last one is fine here.
    const last = localStorage.getItem("pillpal:last-household");
    if (last) router.replace(`/h/${last}`);
    else setChecked(true);
  }, [router]);

  // Signed in (here, after a redirect, or on a new phone): open the account's family, or start one.
  useEffect(() => {
    if (!checked || !user) return;
    let live = true;
    setBusy(true);
    accountHome(user.uid)
      .then((home) => {
        if (!live) return;
        if (home) router.replace(`/h/${home}`);
        else {
          setBusy(false);
          setOnboard(true);
        }
      })
      .catch(() => {
        if (!live) return;
        setBusy(false);
        setError("לא הצלחנו לטעון את החשבון. אפשר לנסות שוב.");
      });
    return () => {
      live = false;
    };
  }, [checked, user, router]);

  const start = async () => {
    setError("");
    if (!enabled) return setOnboard(true); // demo mode: no accounts, data stays in this browser
    if (user) return setOnboard(true);
    try {
      await signInWithGoogle(); // the effect above takes it from here
    } catch {
      setError("הכניסה עם Google לא הצליחה. אפשר לנסות שוב.");
    }
  };

  const create = async (childName: string) => {
    const key = newHouseholdKey();
    const backend = firebaseConfigured ? firestoreBackend(key) : localBackend(key);
    await backend.saveSettings({ ...DEFAULT_SETTINGS, childName });
    if (user) await linkHousehold(user, key);
    localStorage.setItem("pillpal:last-household", key);
    router.push(`/h/${key}/plan`);
  };

  if (!checked || !ready || busy) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        {checked && <Loader2 className="animate-spin text-accent" />}
      </main>
    );
  }

  const cta = (
    <CtaButton onClick={start} signedIn={!!user} enabled={enabled} />
  );

  return (
    <div className="overflow-x-clip">
      <TopBar onStart={start} enabled={enabled} signedIn={!!user} />

      {/* Hero */}
      <header className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-6 md:grid-cols-[1.05fr_1fr] md:gap-14 md:px-8 md:pb-24 md:pt-12">
        <div className="animate-rise relative z-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper/80 px-3.5 py-1.5 text-[13px] font-semibold text-accent">
            <Sparkles size={14} className="text-clay" /> יומן תרופות משפחתי, בעברית
          </p>
          <h1 className="mt-6 text-[42px] font-black leading-[1.05] text-ink sm:text-[54px] lg:text-[62px]">
            כל התרופות של השבוע,
            <br />
            <span className="relative inline-block text-accent">
              בשקט אחד.
              <Underline />
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-muted sm:text-[20px]">
            מתכננים פעם בשבוע, ביום ראשון בערב. מכאן PillPal מזכיר בזמן, מסמן מי נתן ומה, ומראה לכל המשפחה
            מה כבר ניתן ומה הבא בתור.
          </p>
          <div className="mt-8 flex flex-col items-start gap-3">
            {cta}
            <p className="text-[14px] text-muted">בחינם · בלי התקנה · עובד בכל טלפון ואפשר להוסיף למסך הבית</p>
            {error && <p className="text-[14px] font-medium text-danger">{error}</p>}
          </div>
        </div>

        <div className="animate-rise relative [animation-delay:120ms]">
          <div className="absolute -inset-4 -z-10 rotate-2 rounded-[44px] bg-accent-soft md:-inset-6" aria-hidden />
          <div className="relative overflow-hidden rounded-[36px] border border-line shadow-[0_30px_60px_-30px_rgb(60_45_20/0.55)]">
            <Image
              src="/landing/portrait.webp"
              alt="קופסת תרופות שבועית מעץ על מפת פשתן, לצד כוס תה וענפי אקליפטוס באור בוקר"
              width={958}
              height={1200}
              priority
              sizes="(min-width: 768px) 45vw, 100vw"
              className="h-[440px] w-full object-cover sm:h-[560px]"
            />
          </div>
          {/* Little slices of the real app, floating over the photo */}
          <FloatCard className="-start-3 top-8 sm:-start-8">
            <Dot color="#4a9468">
              <Check size={16} strokeWidth={3} />
            </Dot>
            <div>
              <div className="text-[13px] text-muted">08:00 · ניתן ע״י אבא</div>
              <div className="font-semibold">סירופ ויטמין D · 5 מ״ל</div>
            </div>
          </FloatCard>
          <FloatCard className="-end-2 bottom-24 [animation-delay:1.5s] sm:-end-8">
            <Dot color="#d9822b">
              <Clock size={15} strokeWidth={2.6} />
            </Dot>
            <div>
              <div className="text-[13px] text-muted">20:00 · עוד שעה</div>
              <div className="font-semibold">כדור ערב · חצי טבלייה</div>
            </div>
          </FloatCard>
          <FloatCard className="bottom-5 start-6 [animation-delay:3s]">
            <span className="text-[22px]">⭐️</span>
            <div className="font-semibold">כל התרופות של היום ניתנו</div>
          </FloatCard>
        </div>
      </header>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20" id="how">
        <SectionTitle eyebrow="איך זה עובד" title="שלושה צעדים, ואז זה פשוט רץ" />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          <Step n="א" title="מתכננים את השבוע" Icon={ClipboardList}>
            מוסיפים תרופות מתוך מאגר משרד הבריאות או ידנית, ובוחרים שעות, כמויות וימים. בשבוע הבא מעתיקים
            את הקודם בלחיצה.
          </Step>
          <Step n="ב" title="מסמנים במהלך היום" Icon={Check}>
            ציר זמן פשוט של היום. לוחצים על מנה ומסמנים ״ניתן״, ״הקיא/ה״ או ״סירב/ה״, ו־PillPal זוכר מי ומתי.
          </Step>
          <Step n="ג" title="כולם מעודכנים" Icon={HeartHandshake}>
            אמא, אבא, סבתא או המטפלת רואים את אותו יומן מכל טלפון. תזכורת קופצת כשמנה מתאחרת.
          </Step>
        </ol>
      </section>

      {/* Sunday planning */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2 md:gap-16 md:px-8 md:py-20">
        <div className="relative order-last md:order-first">
          <div className="overflow-hidden rounded-[32px] border border-line shadow-[0_30px_60px_-34px_rgb(60_45_20/0.6)]">
            <Image
              src="/landing/planning.webp"
              alt="מחברת תכנון פתוחה, עיפרון, מארגן תרופות מעץ ובקבוקונים על שולחן מטבח באור מנורה"
              width={1342}
              height={896}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="h-auto w-full"
            />
          </div>
          <div className="card absolute -bottom-6 end-6 flex items-center gap-3 px-4 py-3">
            <CalendarDays className="text-clay" size={22} />
            <div>
              <div className="text-[13px] text-muted">יום ראשון, 20:30</div>
              <div className="font-semibold">השבוע מתוכנן ✓</div>
            </div>
          </div>
        </div>
        <div>
          <SectionTitle eyebrow="ביום ראשון בערב" title="עשר דקות של תכנון, שבוע שלם של שקט" align="start" />
          <ul className="mt-8 space-y-4 text-[17px] leading-relaxed">
            <Bullet>מעתיקים את השבוע הקודם, או שבוע מסוים, ומשנים רק את מה שהשתנה.</Bullet>
            <Bullet>שינוי מינון חל מעכשיו והלאה. מה שכבר ניתן נשמר בהיסטוריה בדיוק כפי שהיה.</Bullet>
            <Bullet>בדיקות דם, טיפולים וביקורות נכנסים לאותו יומן, בשבוע, בחודש או בשנה.</Bullet>
            <Bullet>תרופה לימים מסוימים בחודש, או החל מתאריך עתידי? גם זה.</Bullet>
          </ul>
        </div>
      </section>

      {/* Kid mode */}
      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
        <div className="relative overflow-hidden rounded-[40px] bg-sun/35 px-6 py-12 md:px-14 md:py-16">
          <div className="absolute -start-16 -top-16 h-56 w-56 rounded-full bg-sun/50 blur-2xl" aria-hidden />
          <div className="relative grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-[13px] font-bold tracking-[0.06em] text-clay">מצב ילד</p>
              <h2 className="font-display mt-3 text-[34px] font-black leading-tight md:text-[44px]">
                מסך אחד, כפתור אחד גדול: ״לקחתי!״
              </h2>
              <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-ink/75">
                הילד או הילדה רואים רק את התרופה הבאה, בצבע ובסמל שלה, ולוחצים כשלקחו. ההורים רואים את זה מיד,
                ויש כוכבים.
              </p>
            </div>
            <KidPhone />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
        <SectionTitle eyebrow="כל מה שצריך" title="בלי טבלאות אקסל, בלי פתקים על המקרר" />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Feature Icon={BellRing} title="תזכורות לטלפון">
            בשעת המנה, שוב אחרי רבע שעה, והתראה להורים אם עברה חצי שעה בלי סימון.
          </Feature>
          <Feature Icon={MessageCircle} title="הודעות וואטסאפ">
            אפשר לשלוח תזכורת בוואטסאפ, עם קישור שמסמן את המנה בלחיצה.
          </Feature>
          <Feature Icon={Search} title="מאגר משרד הבריאות">
            מחפשים תרופה בשם, והצורה, דרך המתן ומספר הרישום מתמלאים לבד.
          </Feature>
          <Feature Icon={History} title="היסטוריה להדפסה">
            מה ניתן, מתי ועל ידי מי. מדפיסים ומביאים לרופא.
          </Feature>
          <Feature Icon={Link2} title="שיתוף עם המשפחה">
            לינק אחד לכל מי שעוזר, וכל מכשיר מתעדכן בזמן אמת.
          </Feature>
          <Feature Icon={Smile} title="צבע וסמל לכל תרופה">
            ככה גם מי שלא קורא עדיין יודע איזו תרופה עכשיו.
          </Feature>
        </div>
      </section>

      {/* Privacy */}
      <section className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <div className="card flex flex-col gap-5 p-7 md:flex-row md:items-center md:gap-8 md:p-10">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] bg-accent-soft text-accent">
            <LockKeyhole size={30} />
          </span>
          <div>
            <h2 className="font-display text-[26px] font-black">המידע הרפואי שלכם נשאר שלכם</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-muted">
              כל משפחה מקבלת מרחב נפרד משלה, שאי אפשר לחפש או לרשום, ורק מי שקיבל ממכם את הלינק יכול להיכנס.
              אנחנו לא מוכרים מידע ולא מציגים פרסומות. PillPal הוא כלי לארגון, ולא תחליף להנחיות הרופא או
              הרוקח.
            </p>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-10 md:px-8">
        <div className="relative overflow-hidden rounded-[40px] bg-accent px-6 py-14 text-center text-paper md:py-20">
          <Image
            src="/landing/hero.webp"
            alt=""
            fill
            sizes="100vw"
            className="object-cover opacity-20 mix-blend-luminosity"
          />
          <div className="relative">
            <h2 className="font-display text-[36px] font-black leading-tight md:text-[52px]">השבוע הבא כבר מתוכנן?</h2>
            <p className="mx-auto mt-4 max-w-lg text-[17px] text-paper/80">
              נכנסים עם חשבון Google, כותבים למי התרופות, ומתחילים לתכנן.
            </p>
            <div className="mt-8 flex justify-center">
              <CtaButton onClick={start} signedIn={!!user} enabled={enabled} light />
            </div>
          </div>
        </div>
      </section>

      <Footer />

      {onboard && <Onboarding onCreate={create} onClose={() => setOnboard(false)} email={user?.email ?? null} />}
    </div>
  );
}

function TopBar({ onStart, enabled, signedIn }: { onStart: () => void; enabled: boolean; signedIn: boolean }) {
  const [link, setLink] = useState("");
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const linkKey = link.match(/\/h\/([A-Za-z0-9_-]{8,})/)?.[1] ?? null;
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[max(env(safe-area-inset-top),1rem)] md:px-8">
      <div className="flex items-center justify-between gap-3 py-2">
        <Logo />
        <div className="flex items-center gap-2">
          <button
            className="hidden h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-muted hover:text-ink sm:inline-flex"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
          >
            <Link2 size={16} /> יש לי לינק משפחתי
          </button>
          <button onClick={onStart} className="btn btn-quiet h-10 px-4 text-[14px]">
            {enabled && !signedIn ? (
              <>
                <GoogleMark size={16} /> כניסה
              </>
            ) : (
              "להתחיל"
            )}
          </button>
        </div>
      </div>
      <button className="mt-1 text-[13px] font-semibold text-muted underline-offset-4 hover:underline sm:hidden" onClick={() => setOpen((o) => !o)}>
        יש לכם כבר לינק משפחתי?
      </button>
      {open && (
        <div className="animate-fade card mt-3 flex max-w-xl gap-2 p-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="מדביקים כאן את הלינק, https://…/h/…"
            dir="ltr"
            className="h-11 min-w-0 flex-1 rounded-2xl bg-canvas px-4 text-[15px] outline-none"
          />
          <button
            className="btn btn-primary h-11 px-5 disabled:opacity-40"
            disabled={!linkKey}
            onClick={() => linkKey && router.push(`/h/${linkKey}`)}
          >
            פתיחה
          </button>
        </div>
      )}
    </div>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width="36" height="36" viewBox="0 0 512 512" aria-hidden>
        <rect width="512" height="512" rx="128" fill="#2d5b4b" />
        <g transform="rotate(-45 256 256)">
          <rect x="96" y="186" width="320" height="140" rx="70" fill="#f4eee2" />
          <path d="M166 186h90v140h-90a70 70 0 0 1 0-140z" fill="#c4623a" />
        </g>
        <circle cx="378" cy="138" r="34" fill="#efc25a" />
      </svg>
      <span className="font-display text-[24px] font-black tracking-tight" dir="ltr">
        PillPal
      </span>
    </span>
  );
}

function CtaButton({
  onClick, signedIn, enabled, light = false,
}: { onClick: () => void; signedIn: boolean; enabled: boolean; light?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`group btn h-16 gap-3 ps-3 pe-7 text-[18px] shadow-[0_14px_30px_-14px_rgb(30_43_37/0.7)] ${
        light ? "bg-paper text-ink" : "bg-accent text-paper hover:bg-[#244b3e]"
      }`}
    >
      {enabled && !signedIn ? (
        <>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white">
            <GoogleMark size={22} />
          </span>
          כניסה עם Google ומתחילים
        </>
      ) : (
        <>
          <span className={`flex h-11 w-11 items-center justify-center rounded-full ${light ? "bg-accent-soft" : "bg-paper/15"}`}>
            <Sparkles size={20} />
          </span>
          {signedIn ? "יצירת היומן המשפחתי" : "להתחיל עכשיו"}
        </>
      )}
      <ArrowLeft size={20} className="transition-transform group-hover:-translate-x-1" />
    </button>
  );
}

function Onboarding({
  onCreate, onClose, email,
}: { onCreate: (name: string) => Promise<void>; onClose: () => void; email: string | null }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onCreate(name.trim());
    } catch {
      setSaving(false);
      setError("לא הצלחנו ליצור את היומן. אפשר לנסות שוב.");
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button aria-label="סגירה" className="animate-fade absolute inset-0 bg-ink/40 backdrop-blur-[3px]" onClick={onClose} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="animate-sheet pb-safe relative w-full max-w-md rounded-t-[32px] bg-paper px-6 pt-7 sm:rounded-[32px] sm:pb-7"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-clay-soft text-clay">
          <HeartHandshake size={28} />
        </span>
        <h2 className="font-display mt-5 text-[30px] font-black leading-tight">למי התרופות?</h2>
        <p className="mt-2 text-[16px] text-muted">
          השם יופיע במסך הילד ובתזכורות. אפשר לשנות אחר כך בהגדרות.
        </p>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="למשל: נועה"
          maxLength={30}
          className="mt-5 h-14 w-full rounded-2xl border border-line bg-canvas px-4 text-[18px] outline-none focus:border-accent"
        />
        {error && <p className="mt-2 text-[14px] text-danger">{error}</p>}
        <button type="submit" disabled={!name.trim() || saving} className="btn btn-primary mt-5 h-14 w-full text-[17px] disabled:opacity-40">
          {saving ? <Loader2 className="animate-spin" size={20} /> : "יצירת היומן ותכנון השבוע"}
        </button>
        {email && <p className="mt-3 text-center text-[13px] text-muted">מחובר כ־{email}</p>}
        <div className="h-4" />
      </form>
    </div>
  );
}

function Underline() {
  return (
    <svg className="absolute -bottom-2 start-0 h-3 w-full text-clay" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden>
      <path d="M2 8 C 50 2, 120 2, 198 7" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function FloatCard({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div
      className={`animate-float absolute z-10 flex items-center gap-3 rounded-2xl border border-line/80 bg-paper/95 px-3.5 py-2.5 text-[15px] shadow-[0_16px_34px_-16px_rgb(60_45_20/0.55)] backdrop-blur ${className}`}
    >
      {children}
    </div>
  );
}

function Dot({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white" style={{ background: color }}>
      {children}
    </span>
  );
}

function SectionTitle({ eyebrow, title, align = "center" }: { eyebrow: string; title: string; align?: "center" | "start" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : ""}>
      <p className="text-[13px] font-bold tracking-[0.06em] text-clay">{eyebrow}</p>
      <h2 className="font-display mt-3 text-[34px] font-black leading-tight md:text-[44px]">{title}</h2>
    </div>
  );
}

function Step({ n, title, Icon, children }: { n: string; title: string; Icon: typeof Check; children: ReactNode }) {
  return (
    <li className="card relative overflow-hidden p-7">
      <span className="font-display pointer-events-none absolute -top-6 end-3 text-[120px] font-black leading-none text-accent-soft" aria-hidden>
        {n}
      </span>
      <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-paper">
        <Icon size={22} />
      </span>
      <h3 className="relative mt-5 text-[20px] font-bold">{title}</h3>
      <p className="relative mt-2 text-[16px] leading-relaxed text-muted">{children}</p>
    </li>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Check size={14} strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

function Feature({ Icon, title, children }: { Icon: typeof Check; title: string; children: ReactNode }) {
  return (
    <div className="card p-6 transition-transform hover:-translate-y-0.5">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-clay-soft text-clay">
        <Icon size={21} />
      </span>
      <h3 className="mt-4 text-[18px] font-bold">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{children}</p>
    </div>
  );
}

function KidPhone() {
  return (
    <div className="mx-auto w-[260px] rounded-[44px] border-[10px] border-ink bg-[#e3efdf] p-5 text-center shadow-[0_30px_60px_-30px_rgb(30_43_37/0.7)]">
      <div className="mx-auto mb-6 h-1.5 w-16 rounded-full bg-ink/15" />
      <p className="text-[15px] font-semibold text-ink/60">עכשיו, 08:00</p>
      <div className="mx-auto mt-4 flex h-24 w-24 items-center justify-center rounded-[30%] bg-[#4a9468] text-[44px]">🍓</div>
      <p className="font-display mt-4 text-[26px] font-black">סירופ תות</p>
      <p className="text-[15px] text-ink/60">כפית אחת, עם אוכל</p>
      <div className="mt-6 flex h-16 items-center justify-center rounded-full bg-[#4a9468] text-[22px] font-black text-white shadow-[0_10px_20px_-10px_#2f7d4f]">
        לקחתי!
      </div>
      <div className="h-3" />
    </div>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line/80">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-[14px] text-muted md:flex-row md:px-8">
        <Logo className="scale-90" />
        <p>נבנה באהבה בשביל משפחה אחת, ועכשיו גם בשבילכם.</p>
      </div>
    </footer>
  );
}
