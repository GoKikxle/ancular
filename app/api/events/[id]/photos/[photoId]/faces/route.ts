import { NextResponse } from "next/server";
import { uploaderOrAdmin } from "@/lib/event-access";
import { deleteFaces, indexPhotoFaces, rekognitionEnabled } from "@/lib/rekognition";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

/**
 * Find the faces in one uploaded photo (v3 events). The browser sends a resized JPEG
 * (about 2500px on the long side); we index it on AWS and save the faces. Re-sending
 * replaces the photo's faces, which is how re-scans work.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const { id: eventId, photoId } = await params;
  if (!rekognitionEnabled()) return NextResponse.json({ error: "Face matching isn't set up." }, { status: 503 });

  const admin = createAdminClient();
  const { data: photo } = await admin.from("photos").select("id, event_id, uploaded_by").eq("id", photoId).maybeSingle();
  if (!photo || photo.event_id !== eventId) return NextResponse.json({ error: "Photo not found." }, { status: 404 });

  // Hosts and event admins scan any photo; contributors only their own uploads.
  const { allowed, admin: isAdminUser } = await uploaderOrAdmin(eventId, photo.uploaded_by as string | null);
  if (!allowed) return NextResponse.json({ error: "You can't change this photo." }, { status: 403 });

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length < 1000 || bytes.length > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "That photo couldn't be read." }, { status: 400 });
  }

  // Subscription events use the owner's monthly face scans (Ancular admins don't).
  if (!isAdminUser) {
    const { data: ok, error: scanErr } = await admin.rpc("use_face_scan", { p_event: eventId });
    if (scanErr) return NextResponse.json({ error: "Couldn't check your face scans. Try again." }, { status: 500 });
    if (!ok) {
      return NextResponse.json(
        {
          error: "This month's face scans are used up. Add 5,000 more in Settings, or upgrade your plan.",
          code: "scan_limit",
        },
        { status: 403 }
      );
    }
  }

  // Replace any faces from an earlier scan.
  const { data: old } = await admin.from("faces").select("id, rk_face_id").eq("photo_id", photoId);
  const oldRk = (old ?? []).map((f) => f.rk_face_id as string | null).filter((x): x is string => !!x);

  let faces;
  try {
    faces = await indexPhotoFaces(eventId, photoId, bytes);
  } catch (err) {
    console.error("indexPhotoFaces", err);
    return NextResponse.json({ error: "Couldn't read the faces in this photo. Try again." }, { status: 502 });
  }

  if (old?.length) {
    await admin.from("faces").delete().eq("photo_id", photoId);
    if (oldRk.length) await deleteFaces(eventId, oldRk).catch(() => undefined);
  }
  if (faces.length) {
    const { error } = await admin.from("faces").insert(
      faces.map((f) => ({ event_id: eventId, photo_id: photoId, rk_face_id: f.faceId, box: f.box }))
    );
    if (error) {
      await deleteFaces(eventId, faces.map((f) => f.faceId)).catch(() => undefined);
      return NextResponse.json({ error: "Couldn't save the faces. Try again." }, { status: 500 });
    }
  }
  await admin
    .from("photos")
    .update({ status: "ready", face_count: faces.length, indexed_at: new Date().toISOString() })
    .eq("id", photoId);

  return NextResponse.json({ faces: faces.length });
}
