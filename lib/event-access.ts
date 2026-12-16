import "server-only";
import { isAdmin } from "@/lib/admin";
import { getUser } from "@/lib/supabase/server";

/** The signed-in user, and whether they host this event (or are an Ancular admin). */
export async function hostOrAdmin(eventId: string) {
  const { supabase, user, emailVerified } = await getUser();
  if (!user) return { user: null, allowed: false, admin: false };
  if (emailVerified && isAdmin(user.email)) return { user, allowed: true, admin: true };
  const { data } = await supabase.rpc("is_event_host", { p_event: eventId });
  return { user, allowed: !!data, admin: false };
}

/**
 * The signed-in user, and whether they may scan this photo's faces: hosts and event admins for any
 * photo, contributors for photos they uploaded (or an Ancular admin).
 */
export async function uploaderOrAdmin(eventId: string, uploadedBy: string | null) {
  const { supabase, user, emailVerified } = await getUser();
  if (!user) return { user: null, allowed: false, admin: false };
  if (emailVerified && isAdmin(user.email)) return { user, allowed: true, admin: true };
  const { data: host } = await supabase.rpc("is_event_host", { p_event: eventId });
  if (host) return { user, allowed: true, admin: false };
  const { data: canUpload } = await supabase.rpc("can_upload_to_event", { p_event: eventId });
  return { user, allowed: !!canUpload && uploadedBy === user.id, admin: false };
}
