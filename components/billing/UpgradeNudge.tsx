import Link from "next/link";
import { nextEventCoverage, type HostPlanState } from "@/lib/plan-state";
import { PLAN_NAMES, PRICES, TRIAL_DAYS, TRIAL_PHOTOS, formatMoney, n, type Currency } from "@/lib/plans";

const link = "font-semibold text-ink underline underline-offset-4";

/** What covers the host's next event. Dashboard and Create an event. */
export function UpgradeNudge({ host, currency }: { host: HostPlanState; currency: Currency }) {
  const coverage = nextEventCoverage(host);
  const pass = formatMoney(PRICES[currency].pass, currency);

  if (coverage === "trial") {
    return (
      <p className="t-ui max-w-xl rounded-[4px] bg-fill px-3 py-2.5">
        Your first event comes with a free {TRIAL_DAYS}-day trial, up to {n(TRIAL_PHOTOS)} photos. No card needed.{" "}
        <Link href="/pricing" className={link}>
          See plans
        </Link>
      </p>
    );
  }

  if (coverage === "subscription") {
    if (host.eventsLimit === null) return null;
    return (
      <p className="t-ui max-w-xl rounded-[4px] bg-fill px-3 py-2.5">
        {PLAN_NAMES[host.plan]} · {host.eventsCreated} of {host.eventsLimit} new events used this month.
      </p>
    );
  }

  return (
    <p className="t-ui max-w-xl rounded-[4px] bg-fill px-3 py-2.5">
      {host.plan === "free" ? (
        <>
          Your free trial has been used, so a new event needs an Event pass ({pass}, paid when you create it), or{" "}
          <Link href="/settings" className={link}>
            choose a plan
          </Link>{" "}
          if you host often.
        </>
      ) : (
        <>
          You&apos;ve used this month&apos;s {host.eventsLimit} new events. A new event needs an Event pass ({pass}),
          or{" "}
          <Link href="/settings" className={link}>
            upgrade your plan
          </Link>
          .
        </>
      )}
    </p>
  );
}
