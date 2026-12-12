"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { linkHousehold, useAccount } from "@/lib/account";
import { TabBar } from "@/components/TabBar";
import { StoreProvider } from "@/lib/store";

export function HouseholdShell({ householdKey: key, children }: { householdKey: string; children: React.ReactNode }) {
  const path = usePathname();
  const base = `/h/${key}`;
  const { user } = useAccount();
  const router = useRouter();
  // Signed in: every device shows the account's family. Another family's link is remembered, not followed,
  // except on Amit's screen, which always shows the link it was opened with.
  useEffect(() => {
    if (!user) return;
    let live = true;
    linkHousehold(user, key)
      .then(({ primary }) => {
        if (!live || !primary || primary === key || path.startsWith(`/h/${key}/amit`)) return;
        localStorage.setItem("pillpal:last-household", primary);
        router.replace(path.replace(`/h/${key}`, `/h/${primary}`));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [user, key, path, router]);
  const fullscreen = path.startsWith(`${base}/amit`) || path.startsWith(`${base}/add`);
  return (
    <StoreProvider householdKey={key}>
      <div className={`mx-auto max-w-lg ${fullscreen ? "" : "pb-28"}`}>{children}</div>
      {!fullscreen && <TabBar base={base} />}
    </StoreProvider>
  );
}
