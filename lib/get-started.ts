import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileSteps } from "@/lib/org-profile";

export type StepId = "event" | "photos" | "share" | "profile" | "verify" | "library";

export type GetStartedStep = {
  id: StepId;
  title: string;
  /** How to do it, in a line. Answers the questions hosts send us. */
  how: string;
  href: string;
  cta: string;
  done: boolean;
  /** Needs a paid plan; shown with a plan link instead of the action. */
  paid?: boolean;
};

export type GetStarted = { steps: GetStartedStep[]; done: number; total: number };

type Facts = {
  firstEventId: string | null;
  hasEvent: boolean;
  hasPhotos: boolean;
  hasGuests: boolean;
  profileDone: boolean;
  verifyStarted: boolean;
  hasLibrary: boolean;
  paidPlan: boolean;
};

export function buildSteps(f: Facts): GetStarted {
  const ev = f.firstEventId ? `/events/${f.firstEventId}` : "/events/new";
  const steps: GetStartedStep[] = [
    {
      id: "event",
      title: "Create your event",
      how: "Give it a name and date. Each event gets its own invite link and QR code.",
      href: "/events/new",
      cta: "Create event",
      done: f.hasEvent,
    },
    {
      id: "photos",
      title: "Upload your photos",
      how: "Open the event and press Upload photos, or drag them in. Faces are found as each photo lands.",
      href: f.firstEventId ? `${ev}?tab=photos` : "/events/new",
      cta: "Upload photos",
      done: f.hasPhotos,
    },
    {
      id: "share",
      title: "Share the invite with guests",
      how: "In the event's Share tab, copy the link or show the QR code on screen, on tables or in your stories.",
      href: f.firstEventId ? `${ev}?tab=share` : "/events/new",
      cta: "Open Share",
      done: f.hasGuests,
    },
    {
      id: "profile",
      title: "Add your logo and website",
      how: "Open your avatar (top right), then Organisation. Add your name, website and logo; guests see them on every invite.",
      href: "/profile",
      cta: "Open Organisation",
      done: f.profileDone,
    },
    {
      id: "verify",
      title: "Get verified",
      how: "Open your avatar, then Organisation, and send a verification request. Once approved, a Verified badge shows on your invites.",
      href: "/profile#verification",
      cta: "Request verification",
      done: f.verifyStarted,
      paid: !f.paidPlan,
    },
    {
      id: "library",
      title: "Keep your work in the Library",
      how: "Library holds all your photos outside events, in collections and albums. Add the best ones to any event with Add from library.",
      href: "/library",
      cta: "Open Library",
      done: f.hasLibrary,
      paid: !f.paidPlan,
    },
  ];
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length };
}

/** Works out each step from what the host has actually done, so nothing needs ticking. */
export async function loadGetStarted(
  supabase: SupabaseClient,
  userId: string,
  opts: { profile: ProfileSteps; paidPlan: boolean },
): Promise<GetStarted> {
  const { data: events } = await supabase
    .from("events")
    .select("id")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true });
  const ids = (events ?? []).map((e) => e.id as string);

  const [photos, guests, library] = await Promise.all([
    ids.length
      ? supabase.from("photos").select("id", { count: "exact", head: true }).in("event_id", ids)
      : Promise.resolve({ count: 0 }),
    ids.length
      ? supabase
          .from("event_members")
          .select("user_id", { count: "exact", head: true })
          .in("event_id", ids)
          .eq("role", "guest")
      : Promise.resolve({ count: 0 }),
    supabase.from("library_photos").select("id", { count: "exact", head: true }).eq("owner_id", userId),
  ]);

  return buildSteps({
    firstEventId: ids.at(-1) ?? null,
    hasEvent: ids.length > 0,
    hasPhotos: (photos.count ?? 0) > 0,
    hasGuests: (guests.count ?? 0) > 0,
    profileDone: opts.profile.details && opts.profile.logo,
    verifyStarted: opts.profile.verification,
    hasLibrary: (library.count ?? 0) > 0,
    paidPlan: opts.paidPlan,
  });
}
