"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { emailEnabled, esc, sendBatch } from "@/lib/email";
import { plainError } from "@/lib/errors";
import { headers } from "next/headers";
import { siteUrl } from "@/lib/events";
import { getUser } from "@/lib/supabase/server";
import { ROLE_HELP, ROLE_LABEL, isTeamRole, teamJoinUrl, type TeamRole } from "@/lib/team";

export type TeamState = { error?: string; sent?: string } | undefined;

/** The address the owner is using (so preview and live links both work), else the site address. */
async function baseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return siteUrl();
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

const NO_EMAIL = "The invite is saved, but email isn't set up on this site, so it wasn't sent.";

async function orgName(supabase: Awaited<ReturnType<typeof getUser>>["supabase"], userId: string, fallback: string) {
  const { data } = await supabase.from("organisation_profiles").select("org_name").eq("user_id", userId).maybeSingle();
  return (data?.org_name as string | null)?.trim() || fallback;
}

function inviteEmail(to: string, from: string, role: TeamRole, link: string) {
  const subject = `${from} invited you to their team on Ancular`;
  const text = [
    `${from} invited you to join their team on Ancular as ${ROLE_LABEL[role]}.`,
    ROLE_HELP[role],
    "",
    `Accept the invite: ${link}`,
    "",
    "Sign up or sign in with this email address. The link works for 14 days.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f5f4f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;color:#1e1e1e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:8px"><tr><td style="padding:32px">
<p style="margin:0 0 20px;font-size:14px;font-weight:600">ancular</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:500">${esc(from)} invited you to their team</h1>
<p style="margin:0 0 8px;font-size:15px;line-height:1.5">You&rsquo;ll join as <strong>${esc(ROLE_LABEL[role])}</strong>. ${esc(ROLE_HELP[role])}</p>
<p style="margin:24px 0"><a href="${esc(link)}" style="display:inline-block;background:#1e1e1e;color:#fff;text-decoration:none;padding:12px 20px;border-radius:4px;font-size:15px;font-weight:500">Accept the invite</a></p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#6b6662">Sign up or sign in with ${esc(to)}. The link works for 14 days. If you weren&rsquo;t expecting this, you can ignore it.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { to, subject, html, text };
}

/** Owner invites someone by email. Sends the email; if email isn't available, returns the link to share. */
export async function inviteMember(_: TeamState, form: FormData): Promise<TeamState> {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in again." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = String(form.get("role") ?? "");
  if (!isTeamRole(role)) return { error: "Choose a role." };

  const { data: token, error } = await supabase.rpc("team_invite", { p_email: email, p_role: role });
  if (error || !token) return { error: plainError(error?.message, "Couldn't create the invite. Try again.") };

  const link = teamJoinUrl(await baseUrl(), token as string);
  revalidatePath("/profile");
  if (!emailEnabled()) return { error: NO_EMAIL };
  const from = await orgName(supabase, user.id, user.email ?? "Your colleague");
  const res = await sendBatch([inviteEmail(email, from, role, link)]);
  if (res.error || !res.sent) return { error: "The invite is saved, but the email didn't send. Press Resend to try again." };
  return { sent: email };
}

/** Send the invite email again. */
export async function resendInvite(inviteId: string): Promise<TeamState> {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in again." };
  const { data: inv } = await supabase.from("team_invites").select("email, role, token").eq("id", inviteId).maybeSingle();
  if (!inv) return { error: "That invite is gone." };
  const link = teamJoinUrl(await baseUrl(), inv.token as string);
  if (!emailEnabled()) return { error: NO_EMAIL };
  const from = await orgName(supabase, user.id, user.email ?? "Your colleague");
  const res = await sendBatch([inviteEmail(inv.email as string, from, inv.role as TeamRole, link)]);
  return res.sent ? { sent: inv.email as string } : { error: "The email didn't send. Try again in a moment." };
}

export async function cancelInvite(inviteId: string) {
  const { supabase } = await getUser();
  await supabase.rpc("team_cancel_invite", { p_id: inviteId });
  revalidatePath("/profile");
}

export async function setMemberRole(userId: string, role: string): Promise<TeamState> {
  if (!isTeamRole(role)) return { error: "Choose a role." };
  const { supabase } = await getUser();
  const { error } = await supabase.rpc("team_set_role", { p_user: userId, p_role: role });
  if (error) return { error: plainError(error.message, "Couldn't change the role. Try again.") };
  revalidatePath("/profile");
  return {};
}

export async function removeMember(userId: string) {
  const { supabase, user } = await getUser();
  if (!user) return;
  await supabase.rpc("team_remove", { p_owner: user.id, p_user: userId });
  revalidatePath("/profile");
}

/** A member leaves someone else's team. */
export async function leaveTeam(ownerId: string) {
  const { supabase, user } = await getUser();
  if (!user) return;
  await supabase.rpc("team_remove", { p_owner: ownerId, p_user: user.id });
  revalidatePath("/profile");
  revalidatePath("/dashboard");
}

/** The signed-in user accepts an invite link. */
export async function acceptInvite(_: TeamState, form: FormData): Promise<TeamState> {
  const token = String(form.get("token") ?? "");
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in first." };
  const { error } = await supabase.rpc("team_accept", { p_token: token });
  if (error) return { error: plainError(error.message, "Couldn't join the team. Try again.") };
  revalidatePath("/dashboard");
  redirect("/dashboard?joined=1");
}

/** Owner picks which events and Library collections a member can see. */
export async function setMemberAccess(userId: string, eventIds: string[], collectionIds: string[]): Promise<TeamState> {
  const { supabase } = await getUser();
  const { error } = await supabase.rpc("team_set_access", {
    p_user: userId,
    p_events: eventIds.slice(0, 2000),
    p_collections: collectionIds.slice(0, 2000),
  });
  if (error) return { error: plainError(error.message, "Couldn't save their access. Try again.") };
  revalidatePath("/profile");
  return {};
}

/** Add someone to an event (owner), or take them off it (owner, or an event admin for Viewers and Contributors). */
export async function setEventMember(eventId: string, userId: string, on: boolean): Promise<TeamState> {
  const { supabase } = await getUser();
  const { error } = await supabase.rpc("event_set_member", { p_event: eventId, p_user: userId, p_on: on });
  if (error) return { error: plainError(error.message, "Couldn't change who's on this event. Try again.") };
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/profile");
  return {};
}

export async function setCollectionMember(folderId: string, userId: string, on: boolean): Promise<TeamState> {
  const { supabase } = await getUser();
  const { error } = await supabase.rpc("collection_set_member", { p_folder: folderId, p_user: userId, p_on: on });
  if (error) return { error: plainError(error.message, "Couldn't change who's on this collection. Try again.") };
  revalidatePath("/profile");
  return {};
}

/** People for a Library collection, read on demand from the Library. */
export async function getCollectionPeople(folderId: string) {
  const { supabase } = await getUser();
  const { loadCollectionPeople } = await import("@/lib/team");
  return loadCollectionPeople(supabase, folderId);
}
