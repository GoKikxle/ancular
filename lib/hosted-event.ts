import "server-only";
import QRCode from "qrcode";
import { getUser } from "@/lib/supabase/server";
import { getPreviewEvent, previewEnabled } from "@/lib/preview-events";
import { inviteUrl, type EventRow } from "@/lib/events";

/** The event if the signed-in visitor hosts it (or a local preview event), else null. */
export async function loadHostedEvent(id: string): Promise<EventRow | null> {
  const { supabase, user } = await getUser();
  if (!user) return previewEnabled() ? await getPreviewEvent(id) : null;
  const [{ data: event }, { data: me }] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle<EventRow>(),
    supabase.from("event_members").select("role").eq("event_id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  return event && me?.role === "host" ? event : null;
}

/** The invite link, a short version to type, and a QR code for it as SVG. */
export async function inviteQr(code: string) {
  const url = inviteUrl(code);
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
  return { url, short: url.replace(/^https?:\/\//, ""), svg };
}
