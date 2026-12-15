import type { EventPlanState } from "@/lib/plan-state";

const n = (v: number) => v.toLocaleString("en-GB");

/** Why a host can't add another photo to this event right now, if they can't. */
export function uploadBlock(s: EventPlanState): { error: string; code: string } | null {
  if (s.eventPlan === "free") {
    return { error: "Unlock this event with an Event pass or a plan to add photos.", code: "event_locked" };
  }
  if (s.uploadsLimit === 0) {
    if (s.eventPlan === "trial") {
      return { error: "Your free trial has ended. Unlock this event to add more photos.", code: "trial_over" };
    }
    return { error: "Your plan has ended. Choose a plan in Settings to add photos.", code: "plan_ended" };
  }
  if (s.uploadsUsed >= s.uploadsLimit) {
    return { error: `This event has used its ${n(s.uploadsLimit)} uploads.`, code: "event_limit" };
  }
  if (s.eventPlan === "sub" && s.scansLimit !== null && s.scansUsed >= Math.floor(s.scansLimit * 1.1)) {
    return {
      error: "This month's face scans are used up. Add 5,000 more in Settings, or upgrade your plan.",
      code: "scan_limit",
    };
  }
  return null;
}
