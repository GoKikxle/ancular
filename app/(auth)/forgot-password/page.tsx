import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const { next, expired } = await searchParams;
  return (
    <>
      <h1 className="lp-h2">Forgot your password?</h1>
      <p className="lp-lead mb-10 mt-5">
        {expired
          ? "That reset link has expired or was already used. Enter your email for a new one."
          : "Enter your email and we'll send you a link to set a new one."}
      </p>
      <ForgotPasswordForm next={next ?? "/dashboard"} />
    </>
  );
}
