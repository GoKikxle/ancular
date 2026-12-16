import type { SupabaseClient } from "@supabase/supabase-js";
import type { HostPlan } from "@/lib/plans";

export type TeamRole = "viewer" | "contributor" | "event_admin";
/** The signed-in user's role on an account: the owner, a member role, or nothing. */
export type AccountRole = "owner" | TeamRole;

export const TEAM_ROLES: TeamRole[] = ["viewer", "contributor", "event_admin"];

export const ROLE_LABEL: Record<AccountRole, string> = {
  owner: "Owner",
  event_admin: "Event admin",
  contributor: "Contributor",
  viewer: "Viewer",
};

export const ROLE_HELP: Record<TeamRole, string> = {
  viewer: "Sees events, photos, guests and the Library. Can't change anything.",
  contributor: "Uploads photos to events and the Library. Can remove only their own uploads.",
  event_admin: "Creates, renames and deletes events, manages guests and removes any photo. No billing or team settings.",
};

/** Team members allowed on each plan (matches team_seats() in the database). */
export const TEAM_SEATS: Record<HostPlan, number> = { free: 0, pro: 0, premium: 5, enterprise: 10 };

export type TeamMember = { userId: string; email: string; name: string | null; role: TeamRole; joinedAt: string };
export type TeamInvite = { id: string; email: string; role: TeamRole; createdAt: string; expiresAt: string; token: string };
export type MyTeam = { ownerId: string; ownerName: string; role: TeamRole };

export const isTeamRole = (v: unknown): v is TeamRole => TEAM_ROLES.includes(v as TeamRole);

export function teamJoinUrl(base: string, token: string) {
  return `${base}/team/join?token=${encodeURIComponent(token)}`;
}

/** The owner's team: members and open invites. */
export async function loadTeam(supabase: SupabaseClient, ownerId: string) {
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase.rpc("team_list"),
    supabase
      .from("team_invites")
      .select("id, email, role, created_at, expires_at, token")
      .eq("owner_id", ownerId)
      .is("accepted_at", null)
      .order("created_at", { ascending: false }),
  ]);
  return {
    members: ((members ?? []) as Record<string, string>[]).map<TeamMember>((m) => ({
      userId: m.user_id,
      email: m.email,
      name: m.name || null,
      role: m.role as TeamRole,
      joinedAt: m.joined_at,
    })),
    invites: ((invites ?? []) as Record<string, string>[]).map<TeamInvite>((i) => ({
      id: i.id,
      email: i.email,
      role: i.role as TeamRole,
      createdAt: i.created_at,
      expiresAt: i.expires_at,
      token: i.token,
    })),
  };
}

/** Teams the signed-in user belongs to (only while the owner's plan includes teams). */
export async function loadMyTeams(supabase: SupabaseClient): Promise<MyTeam[]> {
  const { data } = await supabase.rpc("my_teams");
  return ((data ?? []) as Record<string, string>[]).map((t) => ({
    ownerId: t.owner_id,
    ownerName: t.owner_name,
    role: t.role as TeamRole,
  }));
}

/** The signed-in user's role on the account that owns this event. */
export async function eventRole(supabase: SupabaseClient, eventId: string): Promise<AccountRole | null> {
  const { data } = await supabase.rpc("event_team_role", { p_event: eventId });
  return (data as AccountRole | null) ?? null;
}

/** What each role may do. Mirrors the database rules; the database has the final say. */
export function can(role: AccountRole | null) {
  const admin = role === "owner" || role === "event_admin";
  return {
    view: !!role,
    upload: admin || role === "contributor",
    manageEvent: admin, // rename, settings, guests, share settings, delete event, delete any photo
    createEvent: admin,
    deleteOwnPhoto: admin || role === "contributor",
    billing: role === "owner",
  };
}

export type PendingInvite = { token: string; ownerName: string; role: TeamRole };

/** Open invites sent to the signed-in user's email, so someone who signs in without the link still sees them. */
export async function loadPendingInvites(supabase: SupabaseClient): Promise<PendingInvite[]> {
  const { data } = await supabase.rpc("my_invites");
  return ((data ?? []) as { token: string; owner_name: string; role: string }[])
    .filter((r) => isTeamRole(r.role))
    .map((r) => ({ token: r.token, ownerName: r.owner_name, role: r.role as TeamRole }));
}
