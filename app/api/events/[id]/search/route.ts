import { NextResponse } from "next/server";
import { MAYBE_SIMILARITY, SURE_SIMILARITY, SelfieError, rekognitionEnabled, searchSelfie } from "@/lib/rekognition";
import { createAdminClient, getUser } from "@/lib/supabase/server";

export const maxDuration = 30;

/**
 * Selfie search for v3 events. The guest's selfie (and an optional head-turned one) is
 * compared on AWS with the faces in this event's photos. The selfie isn't stored anywhere.
 * Saves the guest's matches the same way the database search does, keeping photos they
 * confirmed or rejected.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  if (!rekognitionEnabled()) return NextResponse.json({ error: "Face matching isn't set up." }, { status: 503 });

  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to search." }, { status: 401 });

  const [{ data: member }, { data: consent }] = await Promise.all([
    supabase.rpc("is_approved_member", { p_event: eventId }),
    supabase
      .from("consents")
      .select("id")
      .eq("event_id", eventId)
      .eq("user_id", user.id)
      .is("withdrawn_at", null)
      .eq("adult_confirmed", true)
      .maybeSingle(),
  ]);
  if (!member) return NextResponse.json({ error: "You are not part of this event yet." }, { status: 403 });
  if (!consent) {
    return NextResponse.json(
      { error: "Confirm you are 18 or over and agree to face matching before searching." },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const { data: event } = await admin.from("events").select("status, face_model").eq("id", eventId).maybeSingle();
  if (!event || event.status !== "active") return NextResponse.json({ error: "This event is closed." }, { status: 400 });
  if (event.face_model !== "v3") return NextResponse.json({ error: "Refresh the page and try again." }, { status: 409 });
  const { data: open } = await admin.rpc("event_open_for_guests", { p_event: eventId });
  if (!open) {
    return NextResponse.json({ error: "Photo finding for this event has ended. Ask the host." }, { status: 403 });
  }

  // Guard against runaway costs: 10 searches a day per guest per event.
  const { count } = await admin
    .from("selfie_searches")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("user_id", user.id)
    .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  if ((count ?? 0) >= 10) {
    return NextResponse.json(
      { error: "You've searched this event 10 times today. Your photos are saved below; try again tomorrow." },
      { status: 429 }
    );
  }

  const form = await request.formData();
  const images = form.getAll("selfie").filter((x): x is File => x instanceof File).slice(0, 2);
  if (images.length === 0) return NextResponse.json({ error: "Take a selfie to search." }, { status: 400 });

  const best = new Map<string, number>();
  let read = 0;
  for (const [i, file] of images.entries()) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length > 5 * 1024 * 1024) continue;
    try {
      for (const m of await searchSelfie(eventId, bytes)) {
        if (m.similarity > (best.get(m.photoId) ?? 0)) best.set(m.photoId, m.similarity);
      }
      read++;
    } catch (err) {
      if (err instanceof SelfieError) {
        if (i === 0) {
          return NextResponse.json(
            { error: "We couldn't see a face clearly. Face the camera in good light and try again.", code: "no-face" },
            { status: 422 }
          );
        }
        continue; // the head-turned selfie is optional
      }
      console.error("searchSelfie", err);
      return NextResponse.json({ error: "Could not search just now. Try again." }, { status: 502 });
    }
  }
  if (read === 0) return NextResponse.json({ error: "Take a selfie to search." }, { status: 400 });

  // Keep confirmed and rejected photos; refresh the rest.
  const { data: kept } = await admin
    .from("photo_matches")
    .select("photo_id, confirmed, rejected")
    .eq("event_id", eventId)
    .eq("user_id", user.id)
    .or("confirmed.eq.true,rejected.eq.true");
  const keep = new Set((kept ?? []).map((k) => k.photo_id as string));
  await admin
    .from("photo_matches")
    .delete()
    .eq("event_id", eventId)
    .eq("user_id", user.id)
    .eq("confirmed", false)
    .eq("rejected", false);

  const rows = [...best.entries()]
    .filter(([photoId, sim]) => !keep.has(photoId) && sim >= MAYBE_SIMILARITY)
    .map(([photoId, sim]) => ({
      user_id: user.id,
      event_id: eventId,
      photo_id: photoId,
      distance: +((100 - sim) / 100).toFixed(4),
      confidence: sim >= SURE_SIMILARITY ? "sure" : "maybe",
    }));
  if (rows.length) await admin.from("photo_matches").insert(rows);

  const { data: all } = await admin
    .from("photo_matches")
    .select("photo_id, distance, confidence, confirmed")
    .eq("event_id", eventId)
    .eq("user_id", user.id)
    .eq("rejected", false)
    .order("distance");

  await admin.from("selfie_searches").insert({
    user_id: user.id,
    event_id: eventId,
    codes: read,
    sure: (all ?? []).filter((m) => m.confidence === "sure").length,
    maybe: (all ?? []).filter((m) => m.confidence === "maybe").length,
  });

  return NextResponse.json({ matches: all ?? [] });
}
