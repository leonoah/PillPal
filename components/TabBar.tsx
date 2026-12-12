"use client";

import { CalendarDays, CalendarPlus, House, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabBar({ base }: { base: string }) {
  const path = usePathname();
  const tabs = [
    { href: base, label: "היום", Icon: House },
    { href: `${base}/week`, label: "השבוע", Icon: CalendarDays },
    { href: `${base}/plan`, label: "תכנון", Icon: CalendarPlus },
    { href: `${base}/settings`, label: "הגדרות", Icon: Settings },
  ];
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg justify-around pt-2">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === base ? path === base : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex w-20 flex-col items-center gap-0.5 text-[11px] font-medium ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <Icon size={24} strokeWidth={active ? 2.4 : 1.8} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
