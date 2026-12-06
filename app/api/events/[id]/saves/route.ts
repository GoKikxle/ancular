import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { SAVE_ACTIONS, logSave, type SaveAction } from "@/lib/photo-saves";

/**
 * The guest page reports saves and shares that happen in the browser: "Save all",
 * the share sheet and WhatsApp links. Single "Save full size" downloads are logged by
 * the photo route itself. Only members of the event can log, and only for its photos.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { action?: string; photoId?: string; photos?: number } | null;
  const action = body?.action as SaveAction | undefined;
  if (!action || !SAVE_ACTIONS.includes(action) || action === "save") {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Row level security: guests see an event only if they're in it, and only their matched photos.
  const { data: event } = await supabase.from("events").select("id, owner_id").eq("id", eventId).maybeSingle();
  if (!event) return NextResponse.json({ ok: false }, { status: 404 });
  let photoId: string | null = null;
  if (body?.photoId) {
    const { data: photo } = await supabase
      .from("photos")
      .select("id")
      .eq("id", body.photoId)
      .eq("event_id", eventId)
      .maybeSingle();
    if (!photo) return NextResponse.json({ ok: false }, { status: 404 });
    photoId = photo.id as string;
  }

  await logSave({
    userId: user.id,
    eventId,
    ownerId: event.owner_id as string,
    action,
    photoId,
    photos: action === "save_all" ? Number(body?.photos) || 1 : 1,
  });
  return NextResponse.json({ ok: true });
}
