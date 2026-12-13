"use client";

import { CalendarDays, CalendarPlus, House, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabBar({ base }: { base: string }) {
  const path = usePathname();
  const tabs = [
    { href: base, label: "היום", Icon: House },
    { href: `${base}/week`, label: "יומן", Icon: CalendarDays },
    { href: `${base}/plan`, label: "תכנון", Icon: CalendarPlus },
    { href: `${base}/settings`, label: "הגדרות", Icon: Settings },
  ];
  return (
    <nav className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4">
      <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-1 rounded-full border border-line/80 bg-paper/90 p-1.5 shadow-[0_12px_32px_-12px_rgb(60_45_20/0.35)] backdrop-blur-xl">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === base ? path === base : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold transition-colors ${
                active ? "bg-accent text-paper" : "text-muted hover:text-ink"
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.3 : 1.9} />
              <span className={active ? "" : "max-[360px]:sr-only"}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
