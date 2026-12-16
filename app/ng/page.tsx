import type { Metadata } from "next";
import { HomeV6 } from "@/components/landing/HomeV6";

/** The homepage in naira. Visitors in Nigeria see it at "/" (proxy.ts rewrites to it). */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function HomeNaira() {
  return <HomeV6 currency="NGN" />;
}
