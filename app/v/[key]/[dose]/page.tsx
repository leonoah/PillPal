import type { Metadata } from "next";
import { MarkDose } from "./MarkDose";

export const metadata: Metadata = { title: "סימון תרופה · PillPal", robots: { index: false } };

export default async function MarkPage({ params }: { params: Promise<{ key: string; dose: string }> }) {
  const { key, dose } = await params;
  return <MarkDose householdKey={key} dose={dose} />;
}
