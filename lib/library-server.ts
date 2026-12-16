import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMPTY, type FolderCover, type LibraryFolder, type LibraryPhoto, type LibraryState } from "@/lib/library";

type FolderRow = { id: string; parent_id: string | null; name: string; cover: FolderCover | null; shoot_date: string | null; updated_at: string };
type PhotoRow = { id: string; folder_id: string | null; original_name: string | null; bytes: number; starred: boolean; deleted_at: string | null };

/** Everything the Library pages need for one account (the user's own, or a team they're on), read with their own permissions. */
export async function loadLibrary(supabase: SupabaseClient, userId: string): Promise<LibraryState> {
  const [folders, photos, links, events, used, quota] = await Promise.all([
    supabase.from("library_folders").select("id, parent_id, name, cover, shoot_date, updated_at").eq("owner_id", userId).order("created_at"),
    supabase
      .from("library_photos")
      .select("id, folder_id, original_name, bytes, starred, deleted_at")
      .eq("owner_id", userId)
      .eq("status", "ready")
      .order("created_at")
      .limit(20000),
    supabase
      .from("photos")
      .select("id, event_id, library_photo_id, events!inner(owner_id)")
      .not("library_photo_id", "is", null)
      .eq("events.owner_id", userId)
      .limit(50000),
    supabase
      .from("events")
      .select("id, name, event_date, face_model, status")
      .eq("owner_id", userId)
      .eq("face_model", "v3")
      .order("created_at", { ascending: false }),
    supabase.rpc("library_usage_for", { p_owner: userId }),
    supabase.rpc("library_quota_for", { p_owner: userId }),
  ]);
  if (folders.error || photos.error) return EMPTY;

  const byPhoto = new Map<string, Record<string, string>>();
  for (const l of (links.data ?? []) as { id: string; event_id: string; library_photo_id: string }[]) {
    const m = byPhoto.get(l.library_photo_id) ?? {};
    m[l.event_id] = l.id;
    byPhoto.set(l.library_photo_id, m);
  }

  return {
    folders: (folders.data as FolderRow[]).map(
      (f): LibraryFolder => ({
        id: f.id,
        parentId: f.parent_id,
        name: f.name,
        date: f.shoot_date,
        updatedAt: f.updated_at.slice(0, 10),
        cover: f.cover ?? { kind: "auto" },
      })
    ),
    photos: (photos.data as PhotoRow[]).map((p): LibraryPhoto => {
      const eventPhotos = byPhoto.get(p.id) ?? {};
      return {
        id: p.id,
        folderId: p.folder_id,
        name: p.original_name ?? "Photo",
        src: `/api/library/photos/${p.id}/thumb`,
        bytes: Number(p.bytes) || 0,
        events: Object.keys(eventPhotos),
        eventPhotos,
        starred: p.starred,
        deletedAt: p.deleted_at,
      };
    }),
    events: ((events.data ?? []) as { id: string; name: string; event_date: string | null; status: string }[])
      .filter((e) => e.status !== "archived")
      .map((e) => ({ id: e.id, name: e.name, date: e.event_date })),
    usage: { used: Number(used.data) || 0, quota: Number(quota.data) || 0 },
  };
}

export const LIBRARY_OWNER_COOKIE = "ancular-library-owner";

/**
 * Which account's library to show: the one asked for (if the user is on that team), else the
 * remembered choice, else their own, or their first team's when their own plan has no library.
 */
export async function pickLibraryOwner(supabase: SupabaseClient, userId: string, asked: string | null) {
  const { data: teams } = await supabase.rpc("my_teams");
  const list = ((teams ?? []) as { owner_id: string; owner_name: string; role: string }[]).map((t) => ({
    id: t.owner_id,
    name: t.owner_name,
    role: t.role as "viewer" | "contributor" | "event_admin",
  }));
  const team = asked && asked !== userId ? list.find((t) => t.id === asked) : null;
  if (team) return { owner: team, teams: list };
  if (asked === userId || !list.length) return { owner: { id: userId, name: null, role: "owner" as const }, teams: list };
  const { data: quota } = await supabase.rpc("library_quota_for", { p_owner: userId });
  if (!Number(quota)) return { owner: list[0], teams: list };
  return { owner: { id: userId, name: null, role: "owner" as const }, teams: list };
}
