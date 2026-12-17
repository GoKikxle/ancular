"use client";

import { useState } from "react";
import { MARKETING_WORDING } from "@/components/auth/AuthForm";
import { createClient } from "@/lib/supabase/client";

export function WelcomeForm({ name: initialName, email, next }: { name: string; email: string; next: string }) {
  const [name, setName] = useState(initialName);
  const [isAdult, setIsAdult] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isAdult) {
      setError("Ancular accounts are for adults. Ask a parent or guardian to search for you.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Add your name so hosts know who you are.");
      return;
    }
    setLoading(true);
    const now = new Date().toISOString();
    const { error: err } = await createClient().auth.updateUser({
      data: {
        full_name: name.trim(),
        adult_confirmed_at: now,
        marketing_opt_in: marketing,
        ...(marketing ? { marketing_opt_in_at: now, marketing_opt_in_wording: MARKETING_WORDING } : {}),
      },
    });
    if (err) {
      setError("Couldn't save that. Try again.");
      setLoading(false);
      return;
    }
    window.location.href = next;
  }

  async function signOut() {
    await createClient().auth.signOut();
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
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
        />
        {email && <p className="hint mt-1">Signed in with Google as {email}</p>}
      </div>

      <label className="flex cursor-pointer items-center gap-3 text-[0.875rem] font-medium">
        <input type="checkbox" className="h-[18px] w-[18px]" checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} />
        <span>I&apos;m 18 or older</span>
      </label>

      <label className="flex cursor-pointer items-start gap-3 text-[0.875rem]">
        <input
          type="checkbox"
          className="mt-[1px] h-[18px] w-[18px] shrink-0"
          checked={marketing}
          onChange={(e) => setMarketing(e.target.checked)}
        />
        <span className="text-ink-2">{MARKETING_WORDING}</span>
      </label>

      {error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
        {loading ? "One moment…" : "Continue"}
      </button>
      <p className="t-meta pt-2">
        Not you?{" "}
        <button type="button" onClick={signOut} className="font-semibold text-ink underline underline-offset-4">
          Sign out
        </button>
      </p>
    </form>
  );
}
