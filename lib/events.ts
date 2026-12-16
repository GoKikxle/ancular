export type EventKind = "wedding" | "church" | "party" | "birthday" | "corporate" | "festival" | "other";

/** How many guests the host expects. Drives coverage tips and guest wording for big events. */
export type ExpectedGuests = "under_100" | "100_500" | "500_2000" | "2000_10000" | "10000_plus";

export const EXPECTED_GUESTS: { value: ExpectedGuests; label: string; estimate: number }[] = [
  { value: "under_100", label: "Under 100", estimate: 80 },
  { value: "100_500", label: "100–500", estimate: 300 },
  { value: "500_2000", label: "500–2,000", estimate: 1200 },
  { value: "2000_10000", label: "2,000–10,000", estimate: 5000 },
  { value: "10000_plus", label: "10,000+", estimate: 15000 },
];

export const expectedGuestsOf = (v: string | null | undefined) => EXPECTED_GUESTS.find((g) => g.value === v) ?? null;

/** 500 guests or more: photographers can't capture everyone, so we coach the host and tell guests. */
export const isBigEvent = (v: string | null | undefined) =>
  v === "500_2000" || v === "2000_10000" || v === "10000_plus";
export type JoinMode = "open" | "approval";

export type EventRow = {
  id: string;
  owner_id: string;
  name: string;
  host_name: string | null;
  kind: EventKind;
  event_date: string | null;
  venue: string | null;
  invite_code: string;
  join_mode: JoinMode;
  face_retention_days: number;
  status: "active" | "archived";
  created_at: string;
  /** Free (default) or Event pass unlocked for this event. */
  plan?: "legacy" | "trial" | "free" | "pass" | "sub";
  /** Face model for this event's face codes. Missing on rows from before it existed: treat as "v1". */
  face_model?: "v1" | "v2" | "v3";
  /** Branding shown on the invite and "photos coming soon" page. Paths in the public "branding" bucket. */
  brand_logo_path?: string | null;
  brand_cover_path?: string | null;
  brand_color?: string | null;
  brand_message?: string | null;
  /** False: guests see the "photos coming soon" page even if photos are uploaded. */
  photos_live?: boolean;
  /** When guests were emailed that photos are ready (once per event). */
  photos_notified_at?: string | null;
  /** Host's estimate of guest numbers. Missing on events from before it existed. */
  expected_guests?: ExpectedGuests | null;
};

/** Public URL of a file in the "branding" bucket. */
export function brandUrl(path: string | null | undefined) {
  if (!path) return null;
  // Files we add by hand for a client ship with the site under /brand/<event id>/.
  if (path.startsWith("/brand/")) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/branding/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export type MemberRow = {
  event_id: string;
  user_id: string;
  role: "host" | "guest";
  status: "pending" | "approved" | "declined";
  display_name: string | null;
  requested_at: string;
};

export type PhotoRow = {
  id: string;
  event_id: string;
  original_name: string | null;
  width: number | null;
  height: number | null;
  face_count: number;
  status: "uploading" | "ready" | "failed";
  created_at: string;
  uploaded_by?: string | null;
};

export const KIND_LABELS: Record<EventKind, string> = {
  wedding: "Wedding",
  party: "Party",
  birthday: "Birthday",
  corporate: "Conference or company event",
  festival: "Festival, concert or block party",
  church: "Community gathering",
  other: "Other event",
};

/** Consent wording version. v2 adds the 18-or-over confirmation. */
export const CONSENT_VERSION = "2026-11-v2-18plus";
/** Consent wording for server-side matching with Amazon Rekognition (v3 events). */
export const CONSENT_VERSION_V3 = "2026-12-v3-aws-london-18plus";

export function formatEventDate(date: string | null) {
  if (!date) return null;
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function inviteUrl(code: string) {
  return `${siteUrl()}/e/${code}`;
}
