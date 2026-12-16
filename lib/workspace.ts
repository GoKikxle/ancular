import "server-only";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMyTeams, type AccountRole, type TeamRole } from "@/lib/team";

/** The account the user is working in: their own, or a team they're on. Remembered in a cookie. */
export const WORKSPACE_COOKIE = "ancular-workspace";

export type Workspace = {
  /** The account owner's id: the user's own id, or the team owner's. */
  id: string;
  name: string;
  role: AccountRole;
  own: boolean;
};

export type WorkspaceList = { current: Workspace; all: Workspace[] };

export async function loadWorkspaces(
  supabase: SupabaseClient,
  user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
): Promise<WorkspaceList> {
  const [teams, jar, { data: org }] = await Promise.all([
    loadMyTeams(supabase),
    cookies(),
    supabase.from("organisation_profiles").select("org_name").eq("user_id", user.id).maybeSingle(),
  ]);
  const ownName =
    (org?.org_name as string | null)?.trim() ||
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email ||
    "Your account";
  const own: Workspace = { id: user.id, name: ownName, role: "owner", own: true };
  const all: Workspace[] = [own, ...teams.map((t) => ({ id: t.ownerId, name: t.ownerName, role: t.role as TeamRole, own: false }))];
  const chosen = jar.get(WORKSPACE_COOKIE)?.value;
  const current = all.find((w) => w.id === chosen) ?? own;
  return { current, all };
}
