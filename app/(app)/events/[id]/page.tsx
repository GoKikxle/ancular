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
import { emailEnabled } from "@/lib/email";
import { NavArrowLeft } from "@/components/layout/BackLink";
import { EventPlanBar } from "@/components/billing/EventPlanBar";
import { readEventPlanState, type EventPlanState } from "@/lib/plan-state";
import { visitorCurrency } from "@/lib/currency";
import { PASS_UPLOADS, PLAN_NAMES, PRICES, formatMoney } from "@/lib/plans";

type Tab = "photos" | "guests" | "share" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "photos", label: "Photos" },
  { id: "guests", label: "Guests" },
  { id: "share", label: "Share" },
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
    if (me?.role !== "host") notFound();

    const [{ data: photos }, { data: members }, { count }] = await Promise.all([
      supabase
        .from("photos")
        .select("id, event_id, original_name, width, height, face_count, status, created_at")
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
  const uploadLock = plan ? (uploadBlock(plan)?.error ?? null) : null;
  // A locked event whose owner still has a trial running on another event: point them to it.
  let trialEvent: { id: string; name: string } | null = null;
  if (user && plan?.eventPlan === "free") {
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

      {emailEnabled() && readyPhotos.length > 0 && event.photos_live !== false && (
        <NotifyGuestsCard
          eventId={id}
          guests={guests.filter((g) => g.status === "approved" && g.role !== "host").length}
          notifiedAt={event.photos_notified_at ?? null}
        />
      )}

      <nav className="-mx-4 mt-10 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:mt-12 md:px-0" aria-label="Event sections">
        {TABS.map((t) => (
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
        {tab === "photos" && !uploadLock && (
          <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-3">
            {event.face_model === "v3" && (
              <span data-tour="add-library" className="inline-flex">
                <AddFromLibrary eventId={id} eventName={event.name} />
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
              />
            )}
            <PhotoUploader eventId={id} faceModel={event.face_model ?? "v1"} locked={uploadLock} />
            <PhotoGrid eventId={id} photos={readyPhotos} />
          </div>
        )}
        {tab === "guests" && <GuestList eventId={id} guests={guests} joinMode={event.join_mode} />}
        {tab === "share" && (
          <SharePanel
            url={inviteUrl(event.invite_code)}
            inviteCode={event.invite_code}
            eventName={event.name}
            joinMode={event.join_mode}
            eventId={id}
            bigEvent={isBigEvent(event.expected_guests)}
          />
        )}
        {tab === "settings" && <SettingsPanel event={event} isOwner={!user || event.owner_id === user.id} />}
      </div>
      {tab === "photos" && (!user || event.owner_id === user.id) && <TourAuto name="event" />}
    </div>
  );
}
