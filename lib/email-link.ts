import { safeNextPath } from "@/lib/auth";

export const LINK_TYPES = ["email", "signup", "magiclink", "recovery", "email_change", "invite"] as const;
export type LinkType = (typeof LINK_TYPES)[number];

export const isLinkType = (t: unknown): t is LinkType => typeof t === "string" && (LINK_TYPES as readonly string[]).includes(t);

/**
 * Where to go after an email link. The email template passes Supabase's redirect URL
 * (our /auth/callback?next=…) as redirect_to; we only keep its `next` path.
 */
export function nextFromLink(next: string | null | undefined, redirectTo: string | null | undefined, fallback = "/dashboard") {
  if (next) return safeNextPath(next, fallback);
  if (redirectTo) {
    try {
      return safeNextPath(new URL(redirectTo, "https://ancular.com").searchParams.get("next"), fallback);
    } catch {
      /* not a URL */
    }
  }
  return fallback;
}
