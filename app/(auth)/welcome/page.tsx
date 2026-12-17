import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { needsWelcome, safeNextPath } from "@/lib/auth";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Welcome" };

/** After a first Google sign-in: confirm name, age and marketing choice, once. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destination = safeNextPath(next ?? "/dashboard");
  const { user } = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(destination)}`);
  if (!needsWelcome(user)) redirect(destination);

  const meta = user.user_metadata ?? {};
  const name = String(meta.full_name ?? meta.name ?? "").trim();
  return (
    <>
      <h1 className="lp-h2">Welcome to Ancular</h1>
      <p className="lp-lead mb-10 mt-5">One quick step and you&apos;re in.</p>
      <WelcomeForm name={name} email={user.email ?? ""} next={destination} />
    </>
  );
}
