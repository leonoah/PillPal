import type { Metadata } from "next";
import { HouseholdShell } from "@/components/HouseholdShell";

type Params = Promise<{ key: string }>;

/** Each household gets its own manifest, so "Add to Home Screen" opens this family's link. */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  return { manifest: `/h/${key}/manifest.webmanifest` };
}

export default async function HouseholdLayout({ children, params }: { children: React.ReactNode; params: Params }) {
  const { key } = await params;
  return <HouseholdShell householdKey={key}>{children}</HouseholdShell>;
}
