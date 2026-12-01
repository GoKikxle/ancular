import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EventPlan, HostPlan, Interval } from "@/lib/plans";

/** One event's plan, as its hosts see it (database: event_plan_state). */
export type EventPlanState = {
  eventPlan: EventPlan;
  hostPlan: HostPlan;
  uploadsUsed: number;
  uploadsLimit: number;
  guestOpen: boolean;
  guestUntil: string | null;
  trialEnds: string | null;
  scansUsed: number;
  scansLimit: number | null;
};

/** A host's account plan and this month's usage (database: host_plan_state). */
export type HostPlanState = {
  plan: HostPlan;
  interval: Interval | null;
  status: string | null;
  periodEnd: string | null;
  trialStarted: string | null;
  eventsCreated: number;
  eventsLimit: number | null;
  scansUsed: number;
  scansLimit: number | null;
};

const HOST_PLANS = new Set<HostPlan>(["free", "pro", "premium", "enterprise"]);
const EVENT_PLANS = new Set<EventPlan>(["legacy", "trial", "free", "pass", "sub"]);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function readEventPlanState(supabase: SupabaseClient, eventId: string): Promise<EventPlanState | null> {
  const { data, error } = await supabase.rpc("event_plan_state", { p_event: eventId });
  if (error || !data) return null;
  const r = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    eventPlan: EVENT_PLANS.has(r.event_plan as EventPlan) ? (r.event_plan as EventPlan) : "free",
    hostPlan: HOST_PLANS.has(r.host_plan as HostPlan) ? (r.host_plan as HostPlan) : "free",
    uploadsUsed: Number(r.uploads_used ?? 0),
    uploadsLimit: Number(r.uploads_limit ?? 0),
    guestOpen: !!r.guest_open,
    guestUntil: (r.guest_until as string | null) ?? null,
    trialEnds: (r.trial_ends as string | null) ?? null,
    scansUsed: Number(r.scans_used ?? 0),
    scansLimit: num(r.scans_limit),
  };
}

export async function readHostPlanState(supabase: SupabaseClient): Promise<HostPlanState> {
  const { data } = await supabase.rpc("host_plan_state");
  const r = ((Array.isArray(data) ? data[0] : data) ?? {}) as Record<string, unknown>;
  const plan = HOST_PLANS.has(r.plan as HostPlan) ? (r.plan as HostPlan) : "free";
  const limit = num(r.events_limit);
  return {
    plan,
    interval: r.billing_interval === "year" ? "year" : r.billing_interval === "month" ? "month" : null,
    status: (r.subscription_status as string | null) ?? null,
    periodEnd: (r.current_period_end as string | null) ?? null,
    trialStarted: (r.trial_started_at as string | null) ?? null,
    eventsCreated: Number(r.events_created ?? 0),
    eventsLimit: limit !== null && limit >= 1_000_000 ? null : limit,
    scansUsed: Number(r.scans_used ?? 0),
    scansLimit: num(r.scans_limit),
  };
}

/** What a host sees before creating an event. */
export function nextEventCoverage(host: HostPlanState): "trial" | "subscription" | "needs-pass" {
  if (host.plan !== "free") {
    if (host.eventsLimit === null || host.eventsCreated < host.eventsLimit) return "subscription";
    return "needs-pass";
  }
  return host.trialStarted ? "needs-pass" : "trial";
}

export function shortDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}
