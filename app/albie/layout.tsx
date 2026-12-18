import type { Metadata } from "next";
import "./albie.css";

export const metadata: Metadata = {
  title: { default: "Albie for weddings", template: "%s · Albie" },
  description: "A wedding concierge that looks after your guests, and a receptionist for wedding suppliers. Demo.",
  robots: { index: false, follow: false },
};

export default function AlbieLayout({ children }: { children: React.ReactNode }) {
  return <div className="albie">{children}</div>;
}
