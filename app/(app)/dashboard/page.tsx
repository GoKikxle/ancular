import type { Metadata } from "next";
import Link from "next/link";
import { UpgradeNudge } from "@/components/billing/UpgradeNudge";
import { visitorCurrency } from "@/lib/currency";
import { getUser } from "@/lib/supabase/server";
import { PendingInvites } from "@/components/team/PendingInvites";
import { loadPendingInvites } from "@/lib/team";
import { RoleBadge } from "@/components/team/RoleBadge";
import { loadWorkspaces, type Workspace } from "@/lib/workspace";
import { EventsBoard } from "@/components/dashboard/EventsBoard";
import { loadBoard, type BoardRow } from "@/lib/dashboard";
import { KIND_LABELS, formatEventDate } from "@/lib/events";
import { readHostPlanState } from "@/lib/plan-state";
import { listPreviewEvents } from "@/lib/preview-events";
import { listPreviewPhotos } from "@/lib/preview-photos";
import { loadOrgProfile } from "@/lib/org-profile";
import { GetStartedList } from "@/components/onboarding/GetStartedList";
import { TourAuto } from "@/components/onboarding/Tour";
import { buildSteps, loadGetStarted } from "@/lib/get-started";

export const metadata: Metadata = { title: "Your events" };

/** Accounts made before teams shipped saw the old menu; they get the "what moved" tour instead. */
const TEAMS_RELEASED = new Date("2026-12-17T00:00:00Z");

export default async function DashboardPage() {
  const { supabase, user } = await getUser();

  let hosting: BoardRow[] = [];
  let joined: BoardRow[] = [];
  // A team account picked in the header switcher, or null for your own.
  let team: Workspace | null = null;

  if (!user) {
    const counts = new Map<string, number>();
    for (const photo of await listPreviewPhotos()) {
      if (photo.status === "ready")
        counts.set(photo.event_id, (counts.get(photo.event_id) ?? 0) + 1);
    }
    hosting = (await listPreviewEvents()).map((e) => ({
      id: e.id,
      href: `/events/${e.id}`,
      title: e.name,
      sub: [KIND_LABELS[e.kind], formatEventDate(e.event_date)]
        .filter(Boolean)
        .join(", "),
      past: false,
      tags: [{ label: "Live", tone: "live" as const }],
      meta: `${counts.get(e.id) ?? 0} photos`,
      action: null,
    }));
  } else {
    const ws = await loadWorkspaces(supabase, user);
    team = ws.current.own ? null : ws.current;
    ({ hosting, joined } = await loadBoard(supabase, user.id, team ? { team: { id: team.id, name: team.name } } : {}));
  }

  const host = user ? await readHostPlanState(supabase) : null;
  // Creating is always allowed: an event the plan doesn't cover can be unlocked with a pass.
  // In a team's account only its event admins create events (on the team's plan).
  const canCreate = !team || team.role === "event_admin";
  const org = user ? await loadOrgProfile(supabase, user.id) : null;
  // Local preview has no account, so it shows a half-done list.
  const getStarted =
    user && org && host
      ? await loadGetStarted(supabase, user.id, { profile: org.steps, paidPlan: host.plan !== "free" })
      : buildSteps({
          firstEventId: hosting[0]?.id ?? null,
          hasEvent: true,
          hasPhotos: true,
          hasGuests: false,
          profileDone: false,
          verifyStarted: false,
          hasLibrary: false,
          paidPlan: true,
        });

  const invites = user ? await loadPendingInvites(supabase) : [];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="display">{team ? team.name : "Your events"}</h1>
          {team && <RoleBadge role={team.role} className="mt-3" />}
        </div>
        {canCreate && (
          <Link href="/events/new" className="btn btn-primary btn-lg" data-tour="create">
            Create an event
          </Link>
        )}
      </div>
      {invites.length > 0 && (
        <div className="mt-8">
          <PendingInvites invites={invites} />
        </div>
      )}
      {!team && (
        <div className="mt-8 hidden lg:block lg:empty:hidden">
          <GetStartedList data={getStarted} />
        </div>
      )}
      {/* New hosts get the full tour; people who used Ancular before teams get a short "what moved" tour once. */}
      {user && new Date(user.created_at) < TEAMS_RELEASED ? (
        <TourAuto name="whats-new" />
      ) : (
        !team && <TourAuto name="dashboard" />
      )}
      {host && !team && (
        <div className="mt-8 empty:hidden">
          <UpgradeNudge host={host} currency={await visitorCurrency()} />
        </div>
      )}

      {hosting.length === 0 && joined.length === 0 ? (
        <section className="mt-10 border-t border-hairline pt-8 md:mt-16">
          <h2 className="t-title">No events yet</h2>
          <p className="t-item-sub mt-2 max-w-md">
            {team
              ? `You haven't been added to any of ${team.name}'s events yet. They'll appear here as soon as the account owner adds you.`
              : "Create an event to upload photos and get an invite link for your guests. If someone sent you an invite link, open it and you'll find the event here afterwards."}
          </p>
          {canCreate && (
            <Link href="/events/new" className="btn btn-quiet btn-lg mt-6">
              Create your first event
            </Link>
          )}
        </section>
      ) : (
        <div className="mt-10 md:mt-14">
          <EventsBoard
            hosting={hosting}
            joined={joined}
            defaultTab={hosting.length ? "hosting" : "joined"}
          />
        </div>
      )}
    </div>
  );
}
