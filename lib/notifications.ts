import type { SupabaseClient } from "@supabase/supabase-js";

export type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  created_at: string;
  read: boolean;
  /** Set when it's about a team you're on, not your own account. */
  account_name: string | null;
  account_id: string | null;
};

export async function loadNotifications(supabase: SupabaseClient, limit = 30): Promise<Notification[]> {
  const { data, error } = await supabase.rpc("my_notifications", { p_limit: limit });
  if (error || !Array.isArray(data)) return [];
  return data as Notification[];
}

export async function unreadCount(supabase: SupabaseClient): Promise<number> {
  const { data, error } = await supabase.rpc("my_unread_count");
  return error ? 0 : Number(data ?? 0);
}

/** "Just now", "5m", "3h", "2d", then a date. */
export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
