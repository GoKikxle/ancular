import { redirect } from "next/navigation";

/** Waitlist is closed — Ancular is open to every host (first event on a free trial). */
export default function WaitlistPage() {
  redirect("/signup");
}
