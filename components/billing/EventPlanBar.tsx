"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { goToCheckout } from "./checkout";
import type { Currency, EventPlan, HostPlan } from "@/lib/plans";
import { CardsNote } from "./CardsNote";

type Props = {
  eventId: string;
  eventPlan: EventPlan;
  hostPlan: HostPlan;
  planLabel: string;
  uploadsUsed: number;
  uploadsLimit: number;
  guestOpen: boolean;
  guestUntil: string | null;
  trialEnds: string | null;
  justPaid: boolean;
  passPrice: string;
  extendPrice: string;
  passUploads: number;
  currency: Currency;
  /** The owner's free trial is on a different event. */
  trialEvent?: { id: string; name: string } | null;
  /** Only the account owner pays. Team members see the plan without the buttons. */
  canPay?: boolean;
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** The event's plan, uploads used, how long guests can search, and how to unlock or extend. */
export function EventPlanBar(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<"pass" | "extend" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unpaid = p.eventPlan === "free" || p.eventPlan === "trial" || (p.eventPlan === "sub" && p.hostPlan === "free");
  // Back from paying for a pass, but the webhook hasn't landed yet.
  const waiting = p.justPaid && unpaid;

  // Stripe confirms payment a moment after the redirect back; refresh until the plan updates.
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => router.refresh(), 2500);
    const stop = setTimeout(() => clearInterval(t), 30000);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, [waiting, router]);

  async function buy(kind: "pass" | "extend") {
    setError(null);
    setBusy(kind);
    try {
      await goToCheckout({ kind, eventId: p.eventId });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open checkout.");
      setBusy(null);
    }
  }

  const pct = Math.min(100, Math.round((p.uploadsUsed / Math.max(1, p.uploadsLimit)) * 100));
  const full = p.uploadsLimit > 0 && p.uploadsUsed >= p.uploadsLimit;

  let guestLine: string | null = null;
  if (p.eventPlan === "free") guestLine = "Not unlocked yet: guests can't open it and you can't add photos.";
  else if (p.eventPlan === "trial")
    guestLine = p.guestOpen && p.trialEnds ? `Free trial ends ${day(p.trialEnds)}.` : "Your free trial has ended. Unlock this event to keep it open.";
  else if (p.eventPlan === "pass")
    guestLine = !p.guestUntil
      ? "Guests get a month to find their photos, starting when photos go live."
      : p.guestOpen
        ? `Guests can find their photos until ${day(p.guestUntil)}.`
        : `Photo finding ended on ${day(p.guestUntil)}. Add a month to reopen it.`;
  else if (p.eventPlan === "sub")
    guestLine =
      p.hostPlan !== "free"
        ? "Open to guests while your plan is active."
        : p.guestOpen && p.guestUntil
          ? `Your plan has ended. Guests can find photos until ${day(p.guestUntil)}.`
          : "Your plan has ended, so guests can't open this event.";

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-[4px] bg-fill p-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 md:max-w-md md:flex-1">
        <p className="t-ui tabular-nums">
          <span className="text-ink">{p.planLabel}</span>
          {p.uploadsLimit > 0 && (
            <>
              {" "}
              · {p.uploadsUsed.toLocaleString("en-GB")} of {p.uploadsLimit.toLocaleString("en-GB")} uploads
            </>
          )}
        </p>
        {p.uploadsLimit > 0 && (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--fill-hover)]">
            <div className={`h-full rounded-full ${full ? "bg-danger" : "bg-ink"}`} style={{ width: `${pct}%` }} />
          </div>
        )}
        {waiting ? (
          <p className="t-meta mt-2" aria-live="polite">
            Payment received. Updating your event…
          </p>
        ) : (
          guestLine && <p className="t-meta mt-2">{guestLine}</p>
        )}
        {p.eventPlan === "free" && p.trialEvent && (
          <p className="t-meta mt-2">
            Your free trial is on another event:{" "}
            <Link href={`/events/${p.trialEvent.id}`} className="text-ink underline underline-offset-2">
              {p.trialEvent.name}
            </Link>
            . Add your photos there, or unlock this one.
          </p>
        )}
        {p.canPay === false && unpaid && (
          <p className="t-meta mt-2">Only the account owner can unlock this event.</p>
        )}
        {error && (
          <p role="alert" className="t-ui mt-2 !text-danger">
            {error}
          </p>
        )}
      </div>
      {!waiting && unpaid && p.canPay !== false && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => buy("pass")} disabled={busy !== null}>
            {busy === "pass" ? "Opening checkout…" : `Event pass · ${p.passPrice}`}
          </button>
          <Link href="/settings" className="btn btn-quiet">
            Choose a plan
          </Link>
          <CardsNote currency={p.currency} className="basis-full" />
        </div>
      )}
      {!waiting && p.eventPlan === "pass" && p.canPay !== false && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => buy("extend")} disabled={busy !== null}>
            {busy === "extend" ? "Opening checkout…" : `Add a month · ${p.extendPrice}`}
          </button>
          <CardsNote currency={p.currency} className="basis-full" />
        </div>
      )}
    </div>
  );
}
