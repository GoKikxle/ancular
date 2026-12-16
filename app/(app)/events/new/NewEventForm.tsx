"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { goToCheckout } from "@/components/billing/checkout";
import { EventFields } from "@/components/events/EventFields";
import { createEvent, type FormState } from "../actions";

/** needsPass: the host's trial is used and no plan covers a new event, so it's paid for as it's made. */
export function NewEventForm({
  needsPass: ownNeedsPass = false,
  passPrice = "",
  teams = [],
  defaultTeam = null,
}: {
  needsPass?: boolean;
  passPrice?: string;
  /** Teams where the user is an event admin: they can create the event on that account instead. */
  teams?: { id: string; name: string }[];
  defaultTeam?: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createEvent, undefined);
  const [owner, setOwner] = useState<string>(defaultTeam ?? "");
  // Events made for a team use the team's plan; only your own events may need a pass.
  const needsPass = ownNeedsPass && !owner;
  const [payError, setPayError] = useState<string | null>(null);
  const paying = !!state?.checkoutEventId && !payError;

  useEffect(() => {
    const id = state?.checkoutEventId;
    if (!id) return;
    goToCheckout({ kind: "pass", eventId: id }).catch((e: unknown) =>
      setPayError(e instanceof Error ? e.message : "Couldn't open checkout. Try again."),
    );
  }, [state]);

  return (
    <form action={action} className="mt-10 space-y-6">
      {teams.length > 0 && (
        <div>
          <label htmlFor="owner" className="label">
            Create for
          </label>
          <select id="owner" name="owner" className="field" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">Your own account</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} (team)
              </option>
            ))}
          </select>
          {owner && <p className="hint mt-1.5">The event belongs to the team and uses its plan.</p>}
        </div>
      )}
      <EventFields />

      <label className="flex cursor-pointer items-start gap-3 choice-card p-4">
        <input type="checkbox" name="guests_told" className="mt-0.5 h-[18px] w-[18px] shrink-0" />
        <span className="t-item-sub">
          <strong className="t-item block text-ink">Guests will be told about face matching</strong>
          I&apos;ll let guests know (on the invitation, programme, screen or QR poster) that photos from this event
          are shared with Ancular, and I have the right to upload them.
        </span>
      </label>

      {state?.error && (
        <div className="space-y-3">
          <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
            {state.error}
          </p>
          {state.atLiveLimit && (
            <p className="t-meta">
              <Link href="/settings" className="font-semibold text-ink underline underline-offset-4">
                See plans in Settings
              </Link>
              .
            </p>
          )}
        </div>
      )}

      {payError && state?.checkoutEventId && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {payError}{" "}
          <Link href={`/events/${state.checkoutEventId}?tab=photos`} className="font-semibold underline underline-offset-4">
            Open the event
          </Link>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary btn-lg w-full sm:w-auto" disabled={pending || paying}>
          {pending || paying
            ? needsPass || paying
              ? "Opening checkout…"
              : "Creating…"
            : needsPass
              ? `Create and pay · ${passPrice}`
              : "Create event"}
        </button>
        {needsPass && (
          <Link href="/settings" className="btn btn-quiet btn-lg w-full sm:w-auto">
            Choose a plan instead
          </Link>
        )}
      </div>
    </form>
  );
}
