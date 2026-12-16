import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { KIND_LABELS, formatEventDate, inviteUrl, isBigEvent, type EventRow, type MemberRow, type PhotoRow } from "@/lib/events";
import { getPreviewEvent } from "@/lib/preview-events";
import { listPreviewPhotos } from "@/lib/preview-photos";
import { PhotoUploader } from "@/components/events/PhotoUploader";
import { SharePanel } from "@/components/events/SharePanel";
import { CoveragePanel } from "@/components/events/CoveragePanel";
import { AddFromLibrary } from "@/components/library/AddFromLibrary";
import { GuestList } from "@/components/events/GuestList";
import { PhotoGrid } from "@/components/events/PhotoGrid";
import { SettingsPanel } from "@/components/events/SettingsPanel";
import { NotifyGuestsCard } from "@/components/events/NotifyGuestsCard";
import { TourAuto } from "@/components/onboarding/Tour";
import { uploadBlock } from "@/lib/upload-block";
import { can, loadEventPeople, type AccountRole } from "@/lib/team";
import { PeoplePanel } from "@/components/team/PeoplePanel";
import { RoleBadge } from "@/components/team/RoleBadge";
import { emailEnabled } from "@/lib/email";
import { NavArrowLeft } from "@/components/layout/BackLink";
import { EventPlanBar } from "@/components/billing/EventPlanBar";
import { readEventPlanState, type EventPlanState } from "@/lib/plan-state";
import { visitorCurrency } from "@/lib/currency";
import { PASS_UPLOADS, PLAN_NAMES, PRICES, formatMoney } from "@/lib/plans";

type Tab = "photos" | "guests" | "share" | "team" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "photos", label: "Photos" },
  { id: "guests", label: "Guests" },
  { id: "share", label: "Share" },
  { id: "team", label: "Team" },
  { id: "settings", label: "Settings" },
];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) {
    const preview = await getPreviewEvent(id);
    return { title: preview?.name ?? "Event" };
  }
  const { data } = await supabase.from("events").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Event" };
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; paid?: string }>;
}) {
  const { id } = await params;
  const { tab: rawTab, paid } = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === rawTab) ? (rawTab as Tab) : "photos";

  const [{ supabase, user }, currency] = await Promise.all([getUser(), visitorCurrency()]);
  const preview = user ? null : await getPreviewEvent(id);

  let event: EventRow | null = preview;
  let readyPhotos: PhotoRow[] = [];
  let guests: MemberRow[] = [];
  let consentCount = 0;
  // Local preview: the visitor is the owner.
  let role: AccountRole | null = user ? null : "owner";

  if (user) {
    const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle<EventRow>();
    event = data;
    if (!event) notFound();

    const { data: me } = await supabase
      .from("event_members")
      .select("role, status")
      .eq("event_id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    // The owner and legacy co-hosts are hosts; team members get their team role on the owner's account.
    const { data: teamRole } = await supabase.rpc("event_team_role", { p_event: id });
    role = (teamRole as AccountRole | null) ?? (me?.role === "host" ? "event_admin" : null);
    if (!role) notFound();

    const [{ data: photos }, { data: members }, { count }] = await Promise.all([
      supabase
        .from("photos")
        .select("id, event_id, original_name, width, height, face_count, status, created_at, uploaded_by")
        .eq("event_id", id)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("event_members")
        .select("event_id, user_id, role, status, display_name, requested_at")
        .eq("event_id", id)
        .eq("role", "guest")
        .order("requested_at", { ascending: false }),
      supabase.from("consents").select("id", { count: "exact", head: true }).eq("event_id", id).is("withdrawn_at", null),
    ]);

    readyPhotos = ((photos ?? []) as PhotoRow[]).filter((p) => p.status === "ready");
    guests = (members ?? []) as MemberRow[];
    consentCount = count ?? 0;
  }

  if (preview) {
    readyPhotos = (await listPreviewPhotos(id)).filter((photo) => photo.status === "ready");
  }

  if (!event) notFound();
  // Photos, faces found and guests joined, for the coverage gauge.
  let coverage = {
    photos: readyPhotos.length,
    faces: readyPhotos.reduce((a, p) => a + (p.face_count ?? 0), 0),
    guests: guests.filter((g) => g.status === "approved").length,
  };
  if (user && event.expected_guests) {
    const { data } = await supabase.rpc("event_coverage", { p_event: id });
    const row = (data as { photos: number; faces: number; guests: number }[] | null)?.[0];
    if (row) coverage = { photos: Number(row.photos), faces: Number(row.faces), guests: Number(row.guests) };
  }
  const plan: EventPlanState | null = user ? await readEventPlanState(supabase, id) : null;
  const planLabel = !plan
    ? ""
    : plan.eventPlan === "trial"
      ? "Free trial"
      : plan.eventPlan === "pass"
        ? "Event pass"
        : plan.eventPlan === "sub"
          ? plan.hostPlan === "free"
            ? "Plan ended"
            : PLAN_NAMES[plan.hostPlan]
          : plan.eventPlan === "legacy"
            ? "Beta event"
            : "Not unlocked";
  const pending = guests.filter((g) => g.status === "pending").length;
  const may = can(role);
  // Team tab: who on the owner's team can see this event. For the owner and event admins, once there's a team.
  const people = user && may.manageEvent ? await loadEventPeople(supabase, id) : [];
  const visibleTabs = TABS.filter(
    (t) => (t.id !== "settings" || may.manageEvent) && (t.id !== "team" || (may.manageEvent && people.length > 0)),
  );
  const uploadLock = plan ? (uploadBlock(plan)?.error ?? null) : null;
  // When guests can't open the event, its invite link and QR code are switched off too.
  const shareLock =
    !plan || plan.guestOpen || plan.eventPlan === "legacy"
      ? null
      : plan.eventPlan === "free"
        ? "This event isn't unlocked yet, so its invite link and QR code are off. Unlock it with an Event pass or a plan to share it with guests."
        : plan.eventPlan === "trial"
          ? "Your free trial has ended, so guests can't open this event and its invite link and QR code are off. You can still see and delete your photos. Upgrade to share it again."
          : "Photo finding has ended for this event, so guests can't open it and its invite link and QR code are off. Add a month or choose a plan to reopen it."
  // A locked event whose owner still has a trial running on another event: point them to it.
  let trialEvent: { id: string; name: string } | null = null;
  if (user && plan?.eventPlan === "free" && role === "owner") {
    const { data: tb } = await supabase.from("host_billing").select("trial_event_id").eq("user_id", user.id).maybeSingle();
    const tid = tb?.trial_event_id as string | null;
    if (tid && tid !== id) {
      const { data: te } = await supabase.from("events").select("id, name").eq("id", tid).maybeSingle();
      if (te) trialEvent = { id: te.id as string, name: te.name as string };
    }
  }

  return (
    <div>
      <Link href="/dashboard" className="back-link">
        <NavArrowLeft />
        Your events
      </Link>
      <h1 className="display mt-4">{event.name}</h1>
      {role && role !== "owner" && <RoleBadge role={role} className="mt-3" />}
      <p className="t-lead t-muted mt-4">
        {[KIND_LABELS[event.kind], event.host_name, formatEventDate(event.event_date), event.venue]
          .filter(Boolean)
          .join(", ")}
      </p>

      <dl className="mt-8 grid max-w-md grid-cols-2 border-t border-hairline md:mt-10">
        {[
          { label: "Photos", value: readyPhotos.length },
          { label: "Guests searched", value: consentCount },
        ].map((s) => (
          <div key={s.label} className="flex flex-col-reverse pt-4">
            <dt className="t-meta">{s.label}</dt>
            <dd className="t-title tabular-nums">{s.value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      {may.manageEvent && emailEnabled() && readyPhotos.length > 0 && event.photos_live !== false && (
        <NotifyGuestsCard
          eventId={id}
          guests={guests.filter((g) => g.status === "approved" && g.role !== "host").length}
          notifiedAt={event.photos_notified_at ?? null}
        />
      )}

      <nav className="-mx-4 mt-10 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:mt-12 md:px-0" aria-label="Event sections">
        {visibleTabs.map((t) => (
          <Link
            key={t.id}
            href={`/events/${id}?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className="pill"
            data-tour={`tab-${t.id}`}
          >
            {t.label}
            {t.id === "guests" && pending > 0 && <span className="count">{pending}</span>}
          </Link>
        ))}
        {tab === "photos" && !uploadLock && may.upload && (
          <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
            {event.face_model === "v3" && (
              <span data-tour="add-library" className="inline-flex">
                <AddFromLibrary eventId={id} eventName={event.name} ownerId={event.owner_id} />
              </span>
            )}
            <label htmlFor="event-photo-input" className="btn btn-primary btn-sm cursor-pointer" data-tour="upload">
              Upload photos
            </label>
          </div>
        )}
      </nav>

      <div className="mt-6 border-t border-hairline pt-8 md:pt-10">
        {tab === "photos" && (
          <div className="space-y-10">
            <CoveragePanel
              eventId={id}
              eventName={event.name}
              inviteUrl={inviteUrl(event.invite_code)}
              expected={event.expected_guests}
              {...coverage}
            />
            {plan && plan.eventPlan !== "legacy" && (
              <EventPlanBar
                eventId={id}
                eventPlan={plan.eventPlan}
                hostPlan={plan.hostPlan}
                planLabel={planLabel}
                uploadsUsed={plan.uploadsUsed}
                uploadsLimit={plan.uploadsLimit}
                guestOpen={plan.guestOpen}
                guestUntil={plan.guestUntil}
                trialEnds={plan.trialEnds}
                justPaid={paid === "1"}
                passPrice={formatMoney(PRICES[currency].pass, currency)}
                extendPrice={formatMoney(PRICES[currency].extend, currency)}
                passUploads={PASS_UPLOADS}
                currency={currency}
                trialEvent={trialEvent}
                canPay={role === "owner"}
              />
            )}
            {may.upload && <PhotoUploader eventId={id} faceModel={event.face_model ?? "v1"} locked={uploadLock} />}
            <PhotoGrid
              eventId={id}
              photos={readyPhotos}
              locked={!!shareLock}
              removeScope={may.manageEvent ? "all" : may.upload ? "own" : "none"}
              userId={user?.id ?? null}
            />
          </div>
        )}
        {tab === "guests" && <GuestList eventId={id} guests={guests} joinMode={event.join_mode} readOnly={!may.manageEvent} />}
        {tab === "share" && shareLock && (
          <div className="rounded-[4px] bg-fill px-6 py-12 text-center md:py-16" role="status">
            <p className="t-item">Sharing is off for this event</p>
            <p className="t-item-sub mx-auto mt-2 max-w-md">{shareLock}</p>
            <Link href={`/events/${id}?tab=photos`} className="btn btn-primary btn-sm mt-5">
              See how to unlock it
            </Link>
          </div>
        )}
        {tab === "share" && !shareLock && (
          <SharePanel
            url={inviteUrl(event.invite_code)}
            inviteCode={event.invite_code}
            eventName={event.name}
            joinMode={event.join_mode}
            eventId={id}
            bigEvent={isBigEvent(event.expected_guests)}
          />
        )}
        {tab === "team" && may.manageEvent && role && (
          <div className="max-w-2xl">
            <PeoplePanel kind="event" targetId={id} people={people} me={role} />
          </div>
        )}
        {tab === "settings" && may.manageEvent && <SettingsPanel event={event} isOwner={may.manageEvent} />}
      </div>
      {tab === "photos" && role === "owner" && <TourAuto name="event" />}
    </div>
  );
}
