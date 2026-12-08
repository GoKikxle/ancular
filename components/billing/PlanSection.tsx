"use client";

import { useState } from "react";
import { CardsNote } from "./CardsNote";
import { goToBillingPortal, goToCheckout } from "./checkout";
import {
  LIMITS,
  PLAN_NAMES,
  PRICES,
  SCAN_PACK_SIZE,
  TRIAL_DAYS,
  TRIAL_PHOTOS,
  formatMoney,
  n,
  yearlySaving,
  type HostPlan,
  type Currency,
  type Interval,
  type SubPlan,
} from "@/lib/plans";

type Host = {
  plan: HostPlan;
  interval: Interval | null;
  renews: string | null;
  trialStarted: boolean;
  eventsCreated: number;
  eventsLimit: number | null;
  scansUsed: number;
  scansLimit: number | null;
  hasSubscription: boolean;
};


/** Settings: current plan and usage, choose Pro or Premium (monthly or yearly), scan packs. */
export function PlanSection({
  host,
  justPaid,
  billingOn,
  currency,
}: {
  host: Host;
  justPaid: boolean;
  billingOn: boolean;
  currency: Currency;
}) {
  const money = (x: number) => formatMoney(x, currency);
  const [interval, setInterval] = useState<Interval>(host.interval ?? "month");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const subscribed = host.plan !== "free";

  async function run(key: string, fn: () => Promise<void>) {
    setError(null);
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(null);
    }
  }

  const choices: SubPlan[] = ["pro", "premium"];

  return (
    <div className="space-y-6 scroll-mt-24" id="plan">
      {justPaid && (
        <p className="t-item-sub" aria-live="polite">
          Payment received. It can take a few seconds to show here; refresh if it doesn&apos;t.
        </p>
      )}

      <div className="space-y-1">
        <p className="t-item">
          {subscribed ? PLAN_NAMES[host.plan] : "No plan yet"}
          {subscribed && host.interval ? ` · ${host.interval === "year" ? "yearly" : "monthly"}` : ""}
        </p>
        {subscribed ? (
          <p className="t-item-sub tabular-nums">
            {host.eventsLimit !== null
              ? `${host.eventsCreated} of ${host.eventsLimit} new events this month. `
              : "Unlimited events. "}
            {host.scansLimit !== null ? `${n(host.scansUsed)} of ${n(host.scansLimit)} face scans used. ` : ""}
            {host.renews ? `Renews ${host.renews}.` : ""}
          </p>
        ) : (
          <p className="t-item-sub">
            {host.trialStarted
              ? `Your free trial has been used. Unlock single events with an Event pass (${money(PRICES[currency].pass)}), or choose a plan below.`
              : `Your first event comes with a free ${TRIAL_DAYS}-day trial, up to ${n(TRIAL_PHOTOS)} photos.`}
          </p>
        )}
      </div>

      {subscribed && billingOn && (
        <div className="flex flex-wrap gap-2">
          {host.hasSubscription && (
            <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => run("portal", goToBillingPortal)}>
              {busy === "portal" ? "Opening…" : "Manage billing or cancel"}
            </button>
          )}
          {host.plan !== "enterprise" && (
            <button
              type="button"
              className="btn btn-quiet"
              disabled={busy !== null}
              onClick={() => run("scans", () => goToCheckout({ kind: "scans" }))}
            >
              {busy === "scans" ? "Opening checkout…" : `+${n(SCAN_PACK_SIZE)} face scans · ${money(PRICES[currency].scans)}`}
            </button>
          )}
        </div>
      )}

      {host.plan !== "enterprise" && (
        <div className="space-y-3">
          <div className="inline-flex rounded-full bg-fill p-1" role="radiogroup" aria-label="Billing">
            {(["month", "year"] as const).map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={interval === i}
                onClick={() => setInterval(i)}
                className={`t-ui rounded-full px-4 py-1.5 ${interval === i ? "bg-white text-ink shadow-sm" : "text-ink-3"}`}
              >
                {i === "month" ? "Monthly" : "Yearly"}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {choices.map((plan) => {
              const current = host.plan === plan && host.interval === interval;
              const price = PRICES[currency][plan][interval];
              const l = LIMITS[plan];
              return (
                <div key={plan} className="rounded-[4px] border border-hairline bg-white p-4">
                  <p className="t-item">
                    {PLAN_NAMES[plan]} · {money(price)}/{interval === "year" ? "year" : "month"}
                  </p>
                  <p className="t-meta mt-1">
                    {l.eventsPerMonth} events a month · {n(l.uploadsPerEvent)} photos each · {n(l.scansPerMonth)} face
                    scans
                    {interval === "year" ? ` · save ${money(yearlySaving(plan, currency))}` : ""}
                  </p>
                  {billingOn ? (
                    <button
                      type="button"
                      className={`btn mt-3 w-full ${current ? "btn-quiet" : "btn-primary"}`}
                      disabled={busy !== null || current}
                      onClick={() => run(plan, () => goToCheckout({ kind: "sub", plan, interval }))}
                    >
                      {current
                        ? "Current plan"
                        : busy === plan
                          ? "Opening checkout…"
                          : subscribed
                            ? `Switch to ${PLAN_NAMES[plan]}`
                            : `Choose ${PLAN_NAMES[plan]}`}
                    </button>
                  ) : (
                    <p className="t-meta mt-3">Payments open soon.</p>
                  )}
                </div>
              );
            })}
          </div>
          {billingOn && <CardsNote currency={currency} />}
          {subscribed && (
            <p className="t-meta">Switching plan starts the new one now and credits unused time on the old one.</p>
          )}
          <p className="t-meta">
            Need more? Enterprise is priced for your organisation.{" "}
            <a href="mailto:hello@ancular.com?subject=Ancular%20Enterprise" className="font-semibold text-ink underline underline-offset-4">
              Talk to us
            </a>
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
