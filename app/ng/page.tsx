import type { Metadata } from "next";
import { HomeView } from "@/components/landing/HomeView";

/** The homepage in naira. Visitors in Nigeria see it at "/" (proxy.ts rewrites to it). */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function HomeNaira() {
  return <HomeView currency="NGN" />;
}
