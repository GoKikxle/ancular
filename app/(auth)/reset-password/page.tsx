import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set a new password" };

/** Reached from the reset email (via /auth/callback, which signs them in first). */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { user } = await getUser();
  if (!user) redirect("/forgot-password?expired=1");
  return (
    <>
      <h1 className="lp-h2">Set a new password</h1>
      <p className="lp-lead mb-10 mt-5">Choose a new password for your Ancular account.</p>
      <ResetPasswordForm next={next ?? "/dashboard"} email={user.email ?? null} />
    </>
  );
}
