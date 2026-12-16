"use client";

import { useActionState } from "react";
import { acceptInvite, type TeamState } from "@/app/(app)/profile/team-actions";

export function JoinButton({ token }: { token: string }) {
  const [state, action, pending] = useActionState<TeamState, FormData>(acceptInvite, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
        {pending ? "Joining…" : "Join the team"}
      </button>
      {state?.error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
