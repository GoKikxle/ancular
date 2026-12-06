import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

export type SaveAction = "save" | "save_all" | "share" | "link";
export const SAVE_ACTIONS: SaveAction[] = ["save", "save_all", "share", "link"];

/** Record a save or share. Never throws: a failed log must not stop a guest getting a photo. */
export async function logSave(row: {
  userId: string;
  eventId: string;
  ownerId: string | null;
  action: SaveAction;
  photoId?: string | null;
  photos?: number;
}) {
  try {
    await createAdminClient()
      .from("photo_saves")
      .insert({
        user_id: row.userId,
        event_id: row.eventId,
        photo_id: row.photoId ?? null,
        action: row.action,
        photos: Math.max(1, Math.min(10000, Math.floor(row.photos ?? 1))),
        by_host: row.ownerId === row.userId,
      });
  } catch (err) {
    console.error("photo_saves insert", err);
  }
}
