import { NextResponse } from "next/server";
import { plainError } from "@/lib/errors";
import { deleteFaces, indexPhotoFaces, rekognitionEnabled } from "@/lib/rekognition";
import { VARIANTS, copyObject, deletePrefix, eventPrefix, libraryKey, photoKey, readObject } from "@/lib/storage";
import { createAdminClient, getUser } from "@/lib/supabase/server";

export const maxDuration = 60;

type Result =
  | { status: "added"; photoId: string; faces: number }
  | { status: "already"; photoId: string }
  | { status: "failed"; error: string; code?: string };

/**
 * Add one library photo to an event, without uploading it again: the files are copied
 * across in storage, then faces are found like any other event photo. The event's
 * upload allowance and the host's face scans apply as usual.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ status: "failed", error: "Sign in again." } satisfies Result, { status: 401 });
  if (!rekognitionEnabled()) {
    return NextResponse.json({ status: "failed", error: "Face matching isn't set up." } satisfies Result, { status: 503 });
  }

  const { libraryPhotoId } = (await request.json().catch(() => ({}))) as { libraryPhotoId?: string };
  const [{ data: lib }, { data: event }] = await Promise.all([
    supabase
      .from("library_photos")
      .select("id, owner_id, original_name, width, height, bytes, status, deleted_at")
      .eq("id", libraryPhotoId ?? "")
      .maybeSingle(),
    supabase.from("events").select("id, owner_id, face_model").eq("id", eventId).maybeSingle(),
  ]);
  if (!lib || lib.status !== "ready" || lib.deleted_at) {
    return NextResponse.json({ status: "failed", error: "That photo isn't in your library." } satisfies Result, { status: 404 });
  }
  // The library and the event must be on the same account, and the user must be allowed to add photos there.
  const { data: canUpload } = event ? await supabase.rpc("can_upload_to_event", { p_event: eventId }) : { data: false };
  if (!event || lib.owner_id !== event.owner_id || !canUpload) {
    return NextResponse.json({ status: "failed", error: "You can't add photos to this event." } satisfies Result, { status: 403 });
  }
  if (event.face_model !== "v3") {
    return NextResponse.json(
      { status: "failed", error: "This event is too old for library photos. Upload them instead." } satisfies Result,
      { status: 400 }
    );
  }

  const row = {
    event_id: eventId,
    uploaded_by: user.id,
    original_name: lib.original_name,
    width: lib.width,
    height: lib.height,
    bytes: lib.bytes,
    library_photo_id: lib.id,
  };
  let { data: photo, error } = await supabase.from("photos").insert(row).select("id").single();
  if (error?.code === "23505") {
    // Already in this event. A copy that failed earlier is cleared so it can be tried again.
    const { data: existing } = await supabase
      .from("photos")
      .select("id, status")
      .eq("event_id", eventId)
      .eq("library_photo_id", lib.id)
      .maybeSingle();
    if (existing && existing.status !== "failed") {
      return NextResponse.json({ status: "already", photoId: existing.id } satisfies Result);
    }
    if (existing) await supabase.from("photos").delete().eq("id", existing.id);
    ({ data: photo, error } = await supabase.from("photos").insert(row).select("id").single());
  }
  if (error || !photo) {
    const msg = error?.message?.replace(/^Ancular:\s*/, "");
    return NextResponse.json(
      { status: "failed", error: plainError(msg, "Couldn't add this photo. Try again."), code: "insert" } satisfies Result,
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const fail = async (message: string, code?: string) => {
    await admin.from("photos").update({ status: "failed" }).eq("id", photo.id);
    await deletePrefix(`${eventPrefix(eventId)}${photo.id}/`).catch(() => undefined);
    return NextResponse.json({ status: "failed", error: message, code } satisfies Result, { status: 400 });
  };

  try {
    await Promise.all(VARIANTS.map((v) => copyObject(libraryKey(lib.owner_id, lib.id, v), photoKey(eventId, photo.id, v))));
  } catch (err) {
    console.error("library copy", err);
    return fail("Couldn't copy this photo. Try again.");
  }

  const { data: ok, error: scanErr } = await admin.rpc("use_face_scan", { p_event: eventId });
  if (scanErr) return fail("Couldn't check your face scans. Try again.");
  if (!ok) return fail("This month's face scans are used up. Add 5,000 more in Settings, or upgrade your plan.", "scan_limit");

  let faces;
  try {
    faces = await indexPhotoFaces(eventId, photo.id, await readObject(libraryKey(lib.owner_id, lib.id, "detect")));
  } catch (err) {
    console.error("library indexPhotoFaces", err);
    return fail("Couldn't read the faces in this photo. Try again.");
  }
  if (faces.length) {
    const { error: faceErr } = await admin
      .from("faces")
      .insert(faces.map((f) => ({ event_id: eventId, photo_id: photo.id, rk_face_id: f.faceId, box: f.box })));
    if (faceErr) {
      await deleteFaces(eventId, faces.map((f) => f.faceId)).catch(() => undefined);
      return fail("Couldn't save the faces. Try again.");
    }
  }
  await admin
    .from("photos")
    .update({ status: "ready", face_count: faces.length, indexed_at: new Date().toISOString() })
    .eq("id", photo.id);

  return NextResponse.json({ status: "added", photoId: photo.id, faces: faces.length } satisfies Result);
}
