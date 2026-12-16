import type { Metadata } from "next";
import { UpgradeNudge } from "@/components/billing/UpgradeNudge";
import { visitorCurrency } from "@/lib/currency";
import { nextEventCoverage, readHostPlanState } from "@/lib/plan-state";
import { PRICES, formatMoney } from "@/lib/plans";
import { getUser } from "@/lib/supabase/server";
import { loadMyTeams } from "@/lib/team";
import { NewEventForm } from "./NewEventForm";

export const metadata: Metadata = { title: "Create an event" };

export default async function NewEventPage() {
  const { supabase, user } = await getUser();
  const host = user ? await readHostPlanState(supabase) : null;
  const currency = await visitorCurrency();
  const needsPass = !!host && nextEventCoverage(host) === "needs-pass";
  // Event admins can create events on their team's account (and its plan).
  const teams = user ? (await loadMyTeams(supabase)).filter((t) => t.role === "event_admin") : [];

  return (
    <div className="max-w-xl">
      <h1 className="display">Create an event</h1>
      <p className="t-lead t-muted mt-5">
        You&apos;ll upload photos next, then get the invite link and QR code for your guests.
      </p>
      {host && (
        <div className="mt-8 empty:hidden">
          <UpgradeNudge host={host} currency={currency} />
        </div>
      )}
      <NewEventForm
        needsPass={needsPass}
        passPrice={formatMoney(PRICES[currency].pass, currency)}
        teams={teams.map((t) => ({ id: t.ownerId, name: t.ownerName }))}
        defaultTeam={needsPass && teams.length ? teams[0].ownerId : null}
      />
    </div>
  );
}
