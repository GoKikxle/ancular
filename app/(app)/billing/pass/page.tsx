import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PassUnlockList } from "@/components/billing/PassUnlockList";
import { KIND_LABELS, formatEventDate, type EventRow } from "@/lib/events";
import { billingEnabled } from "@/lib/billing";
import { visitorCurrency } from "@/lib/currency";
import { PASS_GUEST_MONTHS, PASS_UPLOADS, PRICES, formatMoney, n } from "@/lib/plans";
import { readHostPlanState } from "@/lib/plan-state";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Event pass" };

type Membership = { role: "host" | "guest"; events: EventRow | null };

/**
 * Pricing "Event pass" lands here. Stripe needs a specific event, so we either
 * send the host to create one, open the one free event's Photos tab, or let them
 * pick which event to unlock.
 */
export default async function EventPassPage() {
  const { supabase, user } = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/billing/pass")}`);

  if (!billingEnabled()) {
    return (
      <Shell>
        <p className="t-lead t-muted mt-5">Payments aren&apos;t switched on yet. Try again later.</p>
        <Link href="/dashboard" className="btn btn-quiet btn-lg mt-8">
          Back to events
        </Link>
      </Shell>
    );
  }

  const host = await readHostPlanState(supabase);
  if (host.plan !== "free" && (host.eventsLimit === null || host.eventsCreated < host.eventsLimit)) {
    return (
      <Shell>
        <p className="t-lead t-muted mt-5">
          Your plan covers your next event, so you don&apos;t need an Event pass. Create the event from your
          dashboard.
        </p>
        <Link href="/dashboard" className="btn btn-quiet btn-lg mt-8">
          Back to events
        </Link>
      </Shell>
    );
  }

  const { data } = await supabase
    .from("event_members")
    .select("role, events(*)")
    .eq("user_id", user.id)
    .eq("role", "host")
    .order("requested_at", { ascending: false });

  const hosted = ((data ?? []) as unknown as Membership[])
    .map((m) => m.events)
    .filter((e): e is EventRow => !!e);

  if (hosted.length === 0) {
    return (
      <Shell>
        <p className="t-lead t-muted mt-5">
          An Event pass covers one event: up to {n(PASS_UPLOADS)} photos, and guests can find theirs for{" "}
          {PASS_GUEST_MONTHS} month from when photos go live. Create the event first, then unlock it from the Photos tab.
        </p>
        <Link href="/events/new" className="btn btn-primary btn-lg mt-8">
          Create an event
        </Link>
      </Shell>
    );
  }

  const unlockable = hosted.filter((e) => e.plan === "trial" || e.plan === "free");
  if (unlockable.length === 0) {
    return (
      <Shell>
        <p className="t-lead t-muted mt-5">
          Every event you host is already unlocked. Create another event if you need a new pass.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/events/new" className="btn btn-primary btn-lg">
            Create an event
          </Link>
          <Link href="/dashboard" className="btn btn-quiet btn-lg">
            Back to events
          </Link>
        </div>
      </Shell>
    );
  }

  if (unlockable.length === 1) {
    redirect(`/events/${unlockable[0].id}?tab=photos`);
  }

  const currency = await visitorCurrency();
  const pass = formatMoney(PRICES[currency].pass, currency);
  const options = unlockable.map((e) => ({
    id: e.id,
    name: e.name,
    sub: [KIND_LABELS[e.kind], formatEventDate(e.event_date)].filter(Boolean).join(", "),
  }));

  return (
    <Shell>
      <p className="t-lead t-muted mt-5">
        Choose which event to unlock for {pass}. Guests never pay.
      </p>
      <PassUnlockList events={options} passPrice={pass} currency={currency} />
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-xl">
      <h1 className="display">Event pass</h1>
      {children}
    </div>
  );
}
