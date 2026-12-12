"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { linkHousehold, useAccount } from "@/lib/account";
import { TabBar } from "@/components/TabBar";
import { StoreProvider } from "@/lib/store";

export function HouseholdShell({ householdKey: key, children }: { householdKey: string; children: React.ReactNode }) {
  const path = usePathname();
  const base = `/h/${key}`;
  const { user } = useAccount();
  useEffect(() => {
    if (user) linkHousehold(user, key).catch(() => {});
  }, [user, key]);
  const fullscreen = path.startsWith(`${base}/amit`) || path.startsWith(`${base}/add`);
  return (
    <StoreProvider householdKey={key}>
      <div className={`mx-auto max-w-lg ${fullscreen ? "" : "pb-28"}`}>{children}</div>
      {!fullscreen && <TabBar base={base} />}
    </StoreProvider>
  );
}
