import type { Metadata } from "next";
import { UpgradeNudge } from "@/components/billing/UpgradeNudge";
import { visitorCurrency } from "@/lib/currency";
import { nextEventCoverage, readHostPlanState } from "@/lib/plan-state";
import { PRICES, formatMoney } from "@/lib/plans";
import { getUser } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/team";
import { loadWorkspaces } from "@/lib/workspace";
import Link from "next/link";
import { NewEventForm } from "./NewEventForm";

export const metadata: Metadata = { title: "Create an event" };

export default async function NewEventPage() {
  const { supabase, user } = await getUser();
  const host = user ? await readHostPlanState(supabase) : null;
  const currency = await visitorCurrency();
  const needsPass = !!host && nextEventCoverage(host) === "needs-pass";
  // The account picked in the header switcher owns the new event.
  const ws = user ? await loadWorkspaces(supabase, user) : null;
  const team = ws && !ws.current.own ? ws.current : null;
  if (team && team.role !== "event_admin") {
    return (
      <div className="max-w-xl">
        <h1 className="display">Create an event</h1>
        <p className="t-lead t-muted mt-5">
          You&apos;re {team.role === "viewer" ? "a Viewer" : "a Contributor"} on {team.name}, so you can&apos;t create
          events for them. Ask the account owner to make you an Event admin, or switch to your own account to create
          one there.
        </p>
        <Link href="/dashboard" className="btn btn-quiet btn-lg mt-8">
          Back to {team.name}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl">
      <h1 className="display">Create an event</h1>
      <p className="t-lead t-muted mt-5">
        You&apos;ll upload photos next, then get the invite link and QR code for your guests.
      </p>
      {team ? (
        <p className="t-ui mt-8 rounded-[4px] bg-fill px-3 py-2.5">
          This event will belong to <strong>{team.name}</strong> and use their plan. You&apos;re {ROLE_LABEL[team.role] === "Event admin" ? "an" : "a"}{" "}
          {ROLE_LABEL[team.role]} there.
        </p>
      ) : (
        host && (
          <div className="mt-8 empty:hidden">
            <UpgradeNudge host={host} currency={currency} />
          </div>
        )
      )}
      <NewEventForm
        needsPass={needsPass && !team}
        passPrice={formatMoney(PRICES[currency].pass, currency)}
        owner={team?.id ?? null}
      />
    </div>
  );
}
