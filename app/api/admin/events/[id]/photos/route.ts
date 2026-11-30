import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { photoKey, signDownloads } from "@/lib/storage";
import { createAdminClient, getUser } from "@/lib/supabase/server";

/** Admin: the event's ready photos with short-lived links to their originals, for a re-scan. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const { user, emailVerified } = await getUser();
  if (!user || !emailVerified || !isAdmin(user.email)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data } = await createAdminClient()
    .from("photos")
    .select("id")
    .eq("event_id", eventId)
    .eq("status", "ready")
    .order("created_at");
  const ids = (data ?? []).map((p) => p.id as string);
  const urls = await signDownloads(ids.map((id) => photoKey(eventId, id, "original")), 60 * 60);
  return NextResponse.json({
    photos: ids.map((id) => ({ id, url: urls[photoKey(eventId, id, "original")] })).filter((p) => p.url),
  });
}
