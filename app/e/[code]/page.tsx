import type { Metadata } from "next";
import Link from "next/link";
import { BackLink } from "@/components/layout/BackLink";
import { AccountButton, SiteHeader } from "@/components/layout/SiteHeader";
import { GuestFinder, type Match } from "@/components/guest/GuestFinder";
import { JoinForm } from "@/components/guest/JoinForm";
import { ConfirmEmailPanel } from "@/components/auth/ConfirmEmailPanel";
import { isEmailVerified } from "@/lib/auth";
import { getUser } from "@/lib/supabase/server";
import { KIND_LABELS, brandUrl, formatEventDate, type EventKind, isBigEvent } from "@/lib/events";
import { ComingSoon } from "@/components/guest/ComingSoon";
import { VerifiedBadge, type Verification } from "@/components/guest/VerifiedBadge";
import {
  PREVIEW_OWNER_ID,
  getPreviewEventByInviteCode,
  previewEnabled,
} from "@/lib/preview-events";
import {
  continueWithoutAccountHref,
  getPreviewMembership,
  previewGuestActive,
} from "@/lib/preview-guest";

type Invite = {
  id: string;
  name: string;
  host_name: string | null;
  kind: EventKind;
  event_date: string | null;
  join_mode: "open" | "approval";
  status: "active" | "archived";
  brand_logo_path?: string | null;
  brand_cover_path?: string | null;
  brand_color?: string | null;
  brand_message?: string | null;
  /** Missing before migration 0011: treat as ready so nothing changes. */
  photos_ready?: boolean | null;
  verified_name?: string | null;
  verified_domain?: string | null;
  verified_at?: string | null;
  /** 'open', 'not_open' (host hasn't unlocked it) or 'closed' (its time is up). */
  guest_state?: "open" | "not_open" | "closed" | null;
  /** Host's guest estimate; missing before migration 0019. */
  expected_guests?: string | null;
};

function verificationOf(invite: Invite): Verification | null {
  return invite.verified_name && invite.verified_domain && invite.verified_at
    ? { name: invite.verified_name, domain: invite.verified_domain, at: invite.verified_at }
    : null;
}

export const metadata: Metadata = {
  title: "Your event photos",
  robots: { index: false, follow: false },
};

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { code } = await params;
  const { preview: previewParam } = await searchParams;
  const { supabase, user: sessionUser } = await getUser();
  // Preview events store a placeholder owner. That id is not a signed-in visitor.
  const user =
    sessionUser && !(previewEnabled() && sessionUser.id === PREVIEW_OWNER_ID)
      ? sessionUser
      : null;

  let invite: Invite | undefined;
  try {
    const { data, error } = await supabase.rpc("get_event_invite", {
      p_code: code,
    });
    if (!error) invite = (data as Invite[] | null)?.[0];
  } catch {
    invite = undefined;
  }

  // Only events missing from Supabase come from the local preview store.
  // A live invite must not be replaced, even for a signed-out visitor.
  let fromPreviewStore = false;
  let previewFaceModel: "v1" | "v2" | "v3" = "v1";
  if (!invite && previewEnabled()) {
    const preview = await getPreviewEventByInviteCode(code);
    if (preview) {
      fromPreviewStore = true;
      invite = {
        id: preview.id,
        name: preview.name,
        host_name: preview.host_name,
        kind: preview.kind,
        event_date: preview.event_date,
        join_mode: preview.join_mode,
        status: preview.status,
        expected_guests: preview.expected_guests ?? null,
      };
      previewFaceModel = preview.face_model ?? "v1";
    }
  }

  if (!invite || invite.status !== "active") {
    return (
      <Shell>
        <h1 className="display">This invite link isn&apos;t working</h1>
        <p className="t-lead t-muted mt-5">
          It may have been typed wrongly or the event has closed. Ask the host
          to send the link again.
        </p>
        <Link href="/" className="btn btn-quiet btn-lg mt-8">
          Go to Ancular
        </Link>
      </Shell>
    );
  }

  const accountName = user
    ? (user.user_metadata?.full_name as string | undefined)?.trim() ||
      user.email ||
      ""
    : null;
  const header = (
    <EventHeader
      invite={invite}
      accountName={accountName}
      next={`/e/${code}`}
    />
  );
  const next = `/e/${code}`;
  const comingSoon = invite.photos_ready === false;
  const guestClosed = !!invite.guest_state && invite.guest_state !== "open";
  const closedPage = (
    <Shell header={header}>
      <h1 className="display">
        {invite.guest_state === "not_open" ? "This event isn't open yet" : "Photo finding for this event has ended"}
      </h1>
      <p className="t-lead t-muted mt-5">
        {invite.guest_state === "not_open"
          ? "The host hasn't opened it to guests yet. Check back later, or ask them."
          : "Ask the host if you still need your photos. They can reopen it."}
      </p>
    </Shell>
  );
  const comingSoonPage = (state: "signed-out" | "joined") => (
    <ComingSoon
      eventName={invite.name}
      dateLine={formatEventDate(invite.event_date)}
      hostName={invite.host_name}
      logoUrl={brandUrl(invite.brand_logo_path)}
      coverUrl={brandUrl(invite.brand_cover_path)}
      color={invite.brand_color ?? null}
      message={invite.brand_message ?? null}
      verification={verificationOf(invite)}
      state={state}
      next={next}
    />
  );
  // The preview-guest cookie is for local sample events only. On a live invite it must not
  // show the preview join form, which cannot see this event.
  const previewGuest =
    fromPreviewStore && !user && (await previewGuestActive());

  if (previewGuest) {
    const membership = await getPreviewMembership(invite.id);

    if (!membership) {
      return (
        <Shell header={header}>
          <h1 className="display">Join to find your photos</h1>
          <p className="t-lead t-muted mt-5">
            Add your name and you can search straight away.
          </p>
          <JoinForm code={code} defaultName="" />
        </Shell>
      );
    }

    if (membership.status === "pending") {
      return (
        <Shell header={header}>
          <h1 className="display">Waiting for the host to let you in</h1>
          <p className="t-lead t-muted mt-5">
            We&apos;ve told them you asked to join. Check back on this page
            later, or nudge the host on WhatsApp.
          </p>
          <Link href={next} className="btn btn-quiet btn-lg mt-8">
            Check again
          </Link>
        </Shell>
      );
    }

    if (membership.status === "declined") {
      return (
        <Shell header={header}>
          <h1 className="display">
            The host hasn&apos;t added you to this event
          </h1>
          <p className="t-lead t-muted mt-5">
            If you think that&apos;s a mistake, contact the host directly.
          </p>
        </Shell>
      );
    }

    return (
      <Shell header={header} wide>
        <GuestFinder
          eventId={invite.id}
          eventName={invite.name}
          hasConsent={membership.consent}
          initialMatches={[]}
          faceModel={previewFaceModel}
          bigEvent={isBigEvent(invite.expected_guests)}
          preview
        />
      </Shell>
    );
  }

  if (!user) {
    if (guestClosed) return closedPage;
    if (comingSoon) return comingSoonPage("signed-out");
    return (
      <Shell header={header}>
        <h1 className="display">Find every photo you&apos;re in</h1>
        <p className="t-lead t-muted mt-5">
          Create a free account or sign in, then take one selfie. You&apos;ll
          only see photos of you, and your selfie is never kept.
        </p>
        <div className="mt-8 flex flex-col gap-2">
          {fromPreviewStore ? (
            <Link
              href={continueWithoutAccountHref(next)}
              className="btn btn-primary btn-lg"
            >
              Continue as a guest
            </Link>
          ) : null}
          <Link
            href={`/signup?next=${encodeURIComponent(next)}`}
            className={
              fromPreviewStore
                ? "btn btn-quiet btn-lg"
                : "btn btn-primary btn-lg"
            }
          >
            Create an account
          </Link>
          <Link
            href={`/login?next=${encodeURIComponent(next)}`}
            className="btn btn-quiet btn-lg"
          >
            I have an account
          </Link>
        </div>
      </Shell>
    );
  }

  // Guests also create accounts; block join/search until email is confirmed.
  // Local preview-without-account is handled above and never reaches here.
  if (!isEmailVerified(user)) {
    return (
      <Shell header={header}>
        <h1 className="display">Confirm your email to continue</h1>
        <p className="t-lead t-muted mb-8 mt-5">
          We need a confirmed email before you can join this event.
        </p>
        <ConfirmEmailPanel
          email={user.email}
          next={next}
          note="After you open the confirmation link, you’ll come straight back here."
        />
      </Shell>
    );
  }

  const { data: membership } = await supabase
    .from("event_members")
    .select("role, status")
    .eq("event_id", invite.id)
    .eq("user_id", user.id)
    .maybeSingle();

  const hosting = membership?.role === "host";
  if (guestClosed && !hosting) return closedPage;

  if (!membership) {
    const suggested =
      (user.user_metadata?.full_name as string | undefined) ?? "";
    return (
      <Shell header={header}>
        <h1 className="display">Join to find your photos</h1>
        <p className="t-lead t-muted mt-5">
          {invite.join_mode === "approval"
            ? "The host lets each guest in. Add your name so they know it's you."
            : "Add your name and you can search straight away."}
        </p>
        <JoinForm code={code} defaultName={suggested} />
      </Shell>
    );
  }

  if (!hosting && membership.status === "pending") {
    return (
      <Shell header={header}>
        <h1 className="display">Waiting for the host to let you in</h1>
        <p className="t-lead t-muted mt-5">
          We&apos;ve told them you asked to join. Check back on this page later,
          or nudge the host on WhatsApp.
        </p>
        <Link href={next} className="btn btn-quiet btn-lg mt-8">
          Check again
        </Link>
      </Shell>
    );
  }

  if (!hosting && membership.status === "declined") {
    return (
      <Shell header={header}>
        <h1 className="display">
          The host hasn&apos;t added you to this event
        </h1>
        <p className="t-lead t-muted mt-5">
          If you think that&apos;s a mistake, contact the host directly.
        </p>
      </Shell>
    );
  }

  const [{ data: consent }, { data: matches }, { data: eventModel }] =
    await Promise.all([
      supabase
        .from("consents")
        .select("id, adult_confirmed")
        .eq("event_id", invite.id)
        .eq("user_id", user.id)
        .is("withdrawn_at", null)
        .maybeSingle(),
      supabase
        .from("photo_matches")
        .select("photo_id, distance, confidence, confirmed")
        .eq("event_id", invite.id)
        .eq("user_id", user.id)
        .eq("rejected", false)
        .order("distance"),
      supabase
        .from("events")
        .select("face_model")
        .eq("id", invite.id)
        .maybeSingle(),
    ]);

  if (comingSoon && !hosting) return comingSoonPage("joined");
  // Hosts can see what early visitors get from Settings > Preview the page.
  if (hosting && previewParam === "coming-soon") return comingSoonPage("joined");

  return (
    <Shell header={header} wide>
      {hosting && (
        <p className="t-meta mb-6">
          {comingSoon
            ? "You host this event. Until photos are live, guests who open this link see your “photos coming soon” page. Change it in Settings."
            : "You host this event. Guests who open this link see this page."}
        </p>
      )}
      <GuestFinder
        eventId={invite.id}
        eventName={invite.name}
        hasConsent={!!consent?.adult_confirmed}
        initialMatches={(matches ?? []) as Match[]}
        faceModel={(eventModel?.face_model as "v1" | "v2" | "v3" | undefined) ?? "v1"}
        bigEvent={isBigEvent(invite.expected_guests)}
      />
    </Shell>
  );
}

function EventHeader({
  invite,
  accountName,
  next,
}: {
  invite: Invite;
  accountName: string | null;
  next: string;
}) {
  const date = formatEventDate(invite.event_date);
  const verification = verificationOf(invite);
  return (
    <>
      <SiteHeader
        action={
          accountName !== null ? (
            <AccountButton name={accountName} />
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(next)}`}
              className="btn btn-sm btn-quiet"
            >
              Sign in
            </Link>
          )
        }
      />
      <div className="container-page pt-6 md:pt-10">
        {accountName !== null && (
          <div className="mb-4">
            <BackLink fallback="/home" />
          </div>
        )}
        <p className="t-ui">
          {invite.name}
          {date ? `, ${date}` : ` (${KIND_LABELS[invite.kind]})`}
        </p>
        {verification && (
          <div className="mt-2">
            <VerifiedBadge v={verification} />
          </div>
        )}
      </div>
    </>
  );
}

function Shell({
  children,
  header,
  wide,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-dvh">
      {header ?? <SiteHeader />}
      <main className="container-page pb-16 pt-3 md:pb-24">
        <div className={wide ? "" : "max-w-xl"}>{children}</div>
      </main>
    </div>
  );
}
