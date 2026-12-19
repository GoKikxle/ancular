"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { emailNotification } from "@/lib/notify-email";
import { isEmailVerified } from "@/lib/auth";
import { createAdminClient, getUser } from "@/lib/supabase/server";
import { PREVIEW_OWNER_ID, getPreviewEvent, getPreviewEventByInviteCode, previewEnabled } from "@/lib/preview-events";
import { plainError } from "@/lib/errors";
import { joinPreviewGuest, previewGuestActive, setPreviewGuestConsent } from "@/lib/preview-guest";

export type JoinState = { error?: string } | undefined;

export async function joinEvent(code: string, _: JoinState, form: FormData): Promise<JoinState> {
  const { supabase, user: sessionUser } = await getUser();
  const user = sessionUser && !(previewEnabled() && sessionUser.id === PREVIEW_OWNER_ID) ? sessionUser : null;
  const name = String(form.get("display_name") ?? "").trim();
  if (name.length < 2) return { error: "Add your name so the host knows who you are." };

  if (user && !isEmailVerified(user)) {
    return { error: "Confirm your email first. Check your inbox for the Ancular link." };
  }

  if (!user) {
    if (!(await previewGuestActive())) return { error: "Sign in first." };

    // A leftover preview-guest cookie must not handle a live invite. Those join through join_event.
    let liveInvite = false;
    try {
      const { data, error } = await supabase.rpc("get_event_invite", { p_code: code });
      liveInvite = !error && Array.isArray(data) && data.length > 0;
    } catch {
      liveInvite = false;
    }
    if (liveInvite) return { error: "Sign in first." };

    const event = await getPreviewEventByInviteCode(code);
    if (!event || event.status !== "active") return { error: "This invite link isn't working." };
    await joinPreviewGuest(event.id, name);
    revalidatePath(`/e/${code}`);
    return;
  }

  const { error } = await supabase.rpc("join_event", { p_code: code, p_display_name: name });
  if (error) return { error: plainError(error.message, "Could not join this event. Try again.") };
  // Approval-only events: the database told the host and event admins under the bell; email them too.
  const guestId = user.id;
  after(() => emailGuestRequest(guestId));
  revalidatePath(`/e/${code}`);
}

async function emailGuestRequest(guestId: string) {
  try {
    const admin = createAdminClient();
    const since = new Date(Date.now() - 2 * 60_000).toISOString();
    const { data } = await admin
      .from("notifications")
      .select("user_id, title, body, href")
      .eq("kind", "guest_request")
      .like("dedupe", `%:${guestId}`)
      .gte("created_at", since);
    if (!data?.length) return;
    await emailNotification(
      admin,
      data.map((n) => n.user_id as string),
      { title: data[0].title, body: data[0].body, href: data[0].href, cta: "Review the request" },
    );
  } catch {
    /* Email is a nice-to-have here; the bell already has it. */
  }
}

export async function grantPreviewConsent(eventId: string): Promise<{ error?: string }> {
  if (!(await previewGuestActive())) return { error: "Sign in first." };
  const saved = await setPreviewGuestConsent(eventId, true);
  if (!saved) return { error: "Join this event before agreeing to face matching." };
  const event = await getPreviewEvent(eventId);
  if (event) revalidatePath(`/e/${event.invite_code}`);
  return {};
}

export async function withdrawPreviewConsent(eventId: string): Promise<{ error?: string }> {
  if (!(await previewGuestActive())) return { error: "Sign in first." };
  const saved = await setPreviewGuestConsent(eventId, false);
  if (!saved) return { error: "Join this event before agreeing to face matching." };
  const event = await getPreviewEvent(eventId);
  if (event) revalidatePath(`/e/${event.invite_code}`);
  return {};
}
