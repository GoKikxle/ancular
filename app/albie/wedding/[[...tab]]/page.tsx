import type { Metadata } from "next";
import { WeddingApp } from "@/components/albie/wedding-app";

export const metadata: Metadata = { title: "Ada & Tom’s wedding" };

export default async function WeddingPage({ params }: { params: Promise<{ tab?: string[] }> }) {
  const { tab } = await params;
  return <WeddingApp tab={tab?.[0] ?? "home"} />;
}
