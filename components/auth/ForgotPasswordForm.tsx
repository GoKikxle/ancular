"use client";

import { useState } from "react";
import Link from "next/link";
import { safeNextPath } from "@/lib/auth";
import { plainError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm({ next }: { next: string }) {
  const destination = safeNextPath(next);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) return setError("Enter the email you signed up with.");
    setLoading(true);
    const after = `/reset-password?next=${encodeURIComponent(destination)}`;
    const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(after)}`,
    });
    setLoading(false);
    // Same message whether or not the account exists, so this can't be used to check emails.
    if (err && !/not found|no user/i.test(err.message)) {
      return setError(plainError(err.message, "Could not send the reset link. Try again."));
    }
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <div className="rounded-[4px] bg-fill p-5">
        <h2 className="t-item">Check your email</h2>
        <p className="t-item-sub mt-1">
          If there&apos;s an Ancular account for <strong className="text-ink">{sentTo}</strong>, we&apos;ve sent a link to
          set a new password. Open it on this device.
        </p>
        <p className="t-meta mt-3">Not there after a minute? Check spam or promotions.</p>
        <button type="button" onClick={() => setSentTo(null)} className="btn btn-primary btn-sm mt-4">
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input
          id="email"
          type="email"
          inputMode="email"
          className="field"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
        {loading ? "Sending…" : "Send reset link"}
      </button>
      <p className="t-meta">
        Remembered it?{" "}
        <Link href={`/login?next=${encodeURIComponent(destination)}`} className="font-semibold text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </form>
  );
}
