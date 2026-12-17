"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ConfirmEmailPanel } from "@/components/auth/ConfirmEmailPanel";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { isEmailVerified, isUnconfirmedEmailError, safeNextPath } from "@/lib/auth";
import { plainError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

export const MARKETING_WORDING = "Email me Ancular news, tips and offers. You can unsubscribe at any time.";

type Props = {
  mode: Mode;
  /** Where to go after signing in, e.g. an invite page */
  next: string;
  initialError?: string;
  /** Shown above the form, e.g. after a password reset */
  initialNotice?: string;
};

export function AuthForm({ mode, next, initialError, initialNotice }: Props) {
  const isLogin = mode === "login";
  const destination = safeNextPath(next);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  // After a password reset, fill in the email they reset (kept for this tab only).
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = sessionStorage.getItem("ancular-login-email");
        if (saved) {
          sessionStorage.removeItem("ancular-login-email");
          setEmail((e) => e || saved);
        }
      } catch {
        /* storage blocked */
      }
    });
  }, []);
  const [password, setPassword] = useState("");
  const [isAdult, setIsAdult] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [existingAccount, setExistingAccount] = useState(false);

  const callbackUrl = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination)}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setExistingAccount(false);

    if (!isLogin && !isAdult) {
      setError("Ancular accounts are for adults. Ask a parent or guardian to search for you.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    try {
      if (isLogin) {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) {
          if (isUnconfirmedEmailError(err.message)) {
            setNeedsConfirm(true);
            setSentTo(email);
            setLoading(false);
            return;
          }
          throw err;
        }
        const { data } = await supabase.auth.getUser();
        if (data.user && !isEmailVerified(data.user)) {
          setNeedsConfirm(true);
          setSentTo(data.user.email ?? email);
          setLoading(false);
          return;
        }
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: callbackUrl(),
            data: {
              full_name: name.trim(),
              // Opt-in only, never pre-ticked. Kept with when and what they agreed to.
              marketing_opt_in: marketing,
              ...(marketing ? { marketing_opt_in_at: new Date().toISOString(), marketing_opt_in_wording: MARKETING_WORDING } : {}),
            },
          },
        });
        if (err) throw err;
        // Email already registered: Supabase returns a user with no identities and sends no email.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setExistingAccount(true);
          setLoading(false);
          return;
        }
        // Confirm-email on: no session until they click the link.
        if (!data.session || (data.user && !isEmailVerified(data.user))) {
          setNeedsConfirm(true);
          setSentTo(email);
          setLoading(false);
          return;
        }
      }
      window.location.href = destination;
    } catch (err) {
      setError(
        err instanceof Error ? plainError(err.message, "Something went wrong. Try again.") : "Something went wrong. Try again."
      );
      setLoading(false);
    }
  }

  async function handleEmailLink() {
    setError(null);
    if (!email) {
      setError("Enter your email address first.");
      return;
    }
    setLoading(true);
    const { error: err } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callbackUrl() },
    });
    setLoading(false);
    if (err) {
      setError(plainError(err.message, "Could not send the sign-in link. Try again."));
      return;
    }
    setSentTo(email);
  }

  if (needsConfirm) {
    return (
      <ConfirmEmailPanel
        email={sentTo}
        next={destination}
        note={
          isLogin
            ? "That account exists, but the email isn’t confirmed yet. Open the link we sent (or resend it) to continue."
            : destination.startsWith("/e/")
              ? "We sent a confirmation link. After you open it, you’ll come back to your invite."
              : "We sent a confirmation link. After you open it, you can create events."
        }
      />
    );
  }

  if (sentTo) {
    return (
      <div className="rounded-[4px] bg-fill p-5">
        <h2 className="t-item">Check your email</h2>
        <p className="t-item-sub mt-1">
          We sent a sign-in link to <strong className="text-ink">{sentTo}</strong>. Open it on this phone to continue.
        </p>
        <p className="t-meta mt-3">Not there after a minute? Check spam or promotions.</p>
        <button type="button" onClick={() => setSentTo(null)} className="btn btn-primary btn-sm mt-4">
          Use a different email
        </button>
      </div>
    );
  }

  const switchHref = `${isLogin ? "/signup" : "/login"}${next ? `?next=${encodeURIComponent(destination)}` : ""}`;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {initialNotice && !error && (
        <p role="status" className="t-ui rounded-[4px] bg-[rgba(21,122,67,0.08)] px-3 py-2.5 !text-success">
          {initialNotice}
        </p>
      )}
      <GoogleButton next={destination} onError={setError} />
      <div className="flex items-center gap-3 py-1" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        <span className="t-meta">or with email</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>
      {!isLogin && (
        <div>
          <label htmlFor="name" className="label">
            Your name
          </label>
          <input
            id="name"
            className="field"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Adaeze Okafor"
          />
        </div>
      )}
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
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="password" className="label">
            Password
          </label>
          {isLogin && (
            <Link
              href={`/forgot-password${next ? `?next=${encodeURIComponent(destination)}` : ""}`}
              className="t-meta underline underline-offset-4 hover:text-ink"
            >
              Forgot password?
            </Link>
          )}
        </div>
        <PasswordInput
          id="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {!isLogin && <p className="hint mt-1">At least 8 characters. We’ll email you a confirmation link.</p>}
      </div>

      {!isLogin && (
        <label className="flex cursor-pointer items-center gap-3 text-[0.875rem] font-medium">
          <input
            type="checkbox"
            className="h-[18px] w-[18px]"
            checked={isAdult}
            onChange={(e) => setIsAdult(e.target.checked)}
          />
          <span>I&apos;m 18 or older</span>
        </label>
      )}

      {!isLogin && (
        <label className="flex cursor-pointer items-start gap-3 text-[0.875rem]">
          <input
            type="checkbox"
            className="mt-[1px] h-[18px] w-[18px] shrink-0"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
          />
          <span className="text-ink-2">{MARKETING_WORDING}</span>
        </label>
      )}

      {existingAccount && (
        <div role="alert" className="t-ui rounded-[4px] bg-fill px-3 py-2.5">
          <p>You already have an Ancular account with this email. Sign in to continue.</p>
          <p className="pt-2">
            <Link href={switchHref} className="font-semibold text-ink underline underline-offset-4">
              Sign in
            </Link>
            {" · "}
            <Link
              href={`/forgot-password${next ? `?next=${encodeURIComponent(destination)}` : ""}`}
              className="font-semibold text-ink underline underline-offset-4"
            >
              Forgot password?
            </Link>
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
        {loading ? "One moment…" : isLogin ? "Sign in" : "Create account"}
      </button>

      {isLogin && (
        <button type="button" className="btn btn-quiet btn-lg w-full" onClick={handleEmailLink} disabled={loading}>
          Email me a sign-in link instead
        </button>
      )}

      <p className="t-meta pt-2">
        {isLogin ? "New to Ancular? " : "Already have an account? "}
        <Link href={switchHref} className="font-semibold text-ink underline underline-offset-4">
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
