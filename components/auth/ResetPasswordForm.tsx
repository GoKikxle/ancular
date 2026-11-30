"use client";

import { useState } from "react";
import { safeNextPath } from "@/lib/auth";
import { plainError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";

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
    const { error: err } = await createClient().auth.updateUser({ password });
    if (err) {
      setLoading(false);
      return setError(plainError(err.message, "Could not save your new password. Try again."));
    }
    window.location.href = destination;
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
        <input
          id="password"
          type="password"
          className="field"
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
        <input
          id="confirm"
          type="password"
          className="field"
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
