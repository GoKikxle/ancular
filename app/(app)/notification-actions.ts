"use server";

import { getUser } from "@/lib/supabase/server";
import { loadNotifications, type Notification } from "@/lib/notifications";

export async function fetchNotifications(): Promise<Notification[]> {
  const { supabase, user } = await getUser();
  if (!user) return [];
  return loadNotifications(supabase);
}

/** Mark some (or, with no ids, all) of your notifications read. */
export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const { supabase, user } = await getUser();
  if (!user) return;
  await supabase.rpc("mark_notifications_read", { p_ids: ids && ids.length ? ids : null });
}

export async function setNotificationEmails(on: boolean): Promise<{ error?: string }> {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in first." };
  const { error } = await supabase
    .from("notification_settings")
    .upsert({ user_id: user.id, emails: on, updated_at: new Date().toISOString() });
  return error ? { error: "Couldn't save that. Try again." } : {};
}
