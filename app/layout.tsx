import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import "./globals.css";

const rubik = Rubik({ subsets: ["hebrew", "latin"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = {
  title: "PillPal",
  description: "יומן תרופות משפחתי: מתכננים את השבוע פעם אחת, ו־PillPal מזכיר, מסמן ומעדכן את כל המשפחה.",
  applicationName: "PillPal",
  appleWebApp: { capable: true, title: "PillPal", statusBarStyle: "default" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#fbf6f1",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={rubik.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
