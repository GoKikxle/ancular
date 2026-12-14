import type { Metadata } from "next";
import { SupplierApp } from "@/components/albie/supplier-app";

export const metadata: Metadata = { title: "Northlight Photography" };

export default async function SupplierPage({ params }: { params: Promise<{ tab?: string[] }> }) {
  const { tab } = await params;
  return <SupplierApp tab={tab?.[0] ?? "home"} />;
}
