import type { Metadata } from "next";
import { Landing } from "@/components/Landing";

export const metadata: Metadata = {
  title: "PillPal · יומן התרופות של המשפחה",
  description:
    "מתכננים את התרופות של השבוע פעם אחת, ביום ראשון בערב. PillPal מזכיר בזמן, מסמן מי נתן ומה, ומעדכן את כל המשפחה. בחינם, בעברית, בטלפון.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "PillPal · יומן התרופות של המשפחה",
    description: "מתכננים פעם בשבוע. כל השאר קורה מעצמו.",
    images: [{ url: "/landing/hero-soft.webp", width: 1456, height: 816 }],
    locale: "he_IL",
    type: "website",
  },
};

export default function Home() {
  return <Landing />;
}
