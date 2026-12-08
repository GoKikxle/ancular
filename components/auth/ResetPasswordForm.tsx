"use client";

import { useState } from "react";
import { safeNextPath } from "@/lib/auth";
import { plainError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "@/components/auth/PasswordInput";

export function ResetPasswordForm({ next, email }: { next: string; email: string | null }) {
  const destination = safeNextPath(next);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setLoading(false);
      return setError(plainError(err.message, "Could not save your new password. Try again."));
    }
    // Sign out and send them to sign in with the new password, so they know it works.
    await supabase.auth.signOut();
    try {
      if (email) sessionStorage.setItem("ancular-login-email", email);
    } catch {
      /* storage blocked: they type it */
    }
    window.location.href = `/login?${new URLSearchParams({ reset: "1", next: destination })}`;
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {email && (
        <p className="t-ui">
          For <strong>{email}</strong>
        </p>
      )}
      <div>
        <label htmlFor="password" className="label">
          New password
        </label>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="hint mt-1">At least 8 characters.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">
          Type it again
        </label>
        <PasswordInput
          id="confirm"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
        {loading ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
