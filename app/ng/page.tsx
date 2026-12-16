import type { Metadata } from "next";
import { HomeV5 } from "@/components/landing/HomeV5";

/** The homepage in naira. Visitors in Nigeria see it at "/" (proxy.ts rewrites to it). */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function HomeNaira() {
  return <HomeV5 currency="NGN" />;
}
