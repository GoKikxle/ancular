import type { Metadata } from "next";
import { HomeV4 } from "@/components/landing/HomeV4";

/** The homepage in naira. Visitors in Nigeria see it at "/" (proxy.ts rewrites to it). */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function HomeNaira() {
  return <HomeV4 currency="NGN" />;
}
