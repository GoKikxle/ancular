import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isLinkType, nextFromLink } from "@/lib/email-link";

export const metadata: Metadata = { title: "Continue", robots: { index: false } };

const COPY = {
  recovery: { title: "Reset your password", lead: "Tap below to choose a new password.", button: "Continue" },
  email_change: { title: "Confirm your new email", lead: "Tap below to finish changing your email.", button: "Confirm email" },
  confirm: { title: "Confirm your email", lead: "Tap below to finish setting up your account.", button: "Confirm email" },
  signin: { title: "Sign in to Ancular", lead: "Tap below to sign in.", button: "Sign in" },
};

/**
 * Landing page for links in our emails. It works in any browser, even one that didn't
 * start the sign-up or reset (the WhatsApp in-app browser, then Gmail opening Chrome).
 * The one-time token is only used when the person taps the button, so email scanners
 * that open links can't use it up first.
 */
export default async function ConfirmLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string; redirect_to?: string }>;
}) {
  const { token_hash, type, next, redirect_to } = await searchParams;
  const dest = nextFromLink(next, redirect_to);
  if (!token_hash || !isLinkType(type)) redirect(`/login?error=link&next=${encodeURIComponent(dest)}`);

  const copy =
    type === "recovery" ? COPY.recovery : type === "email_change" ? COPY.email_change : type === "magiclink" ? COPY.signin : COPY.confirm;

  return (
    <>
      <h1 className="lp-h2">{copy.title}</h1>
      <p className="lp-lead mb-10 mt-5">{copy.lead}</p>
      <form action="/auth/verify" method="post">
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={dest} />
        <button type="submit" className="btn btn-primary w-full">
          {copy.button}
        </button>
      </form>
    </>
  );
}
