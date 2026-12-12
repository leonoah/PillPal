"use client";

import { useParams, usePathname } from "next/navigation";
import { TabBar } from "@/components/TabBar";
import { StoreProvider } from "@/lib/store";

export default function HouseholdLayout({ children }: { children: React.ReactNode }) {
  const { key } = useParams<{ key: string }>();
  const path = usePathname();
  const base = `/h/${key}`;
  const fullscreen = path.startsWith(`${base}/amit`) || path.startsWith(`${base}/add`);
  return (
    <StoreProvider householdKey={key}>
      <div className={`mx-auto max-w-lg ${fullscreen ? "" : "pb-28"}`}>{children}</div>
      {!fullscreen && <TabBar base={base} />}
    </StoreProvider>
  );
}
