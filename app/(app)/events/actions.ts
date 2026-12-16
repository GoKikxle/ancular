"use server";

import { deleteCollection, deleteFaces, rekognitionEnabled } from "@/lib/rekognition";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isEmailVerified } from "@/lib/auth";
import { getUser } from "@/lib/supabase/server";
import { deletePrefix, eventPrefix } from "@/lib/storage";
import { EXPECTED_GUESTS, type EventKind, type ExpectedGuests, type JoinMode } from "@/lib/events";
import {
  createPreviewEvent,
  deletePreviewEvent,
  getPreviewEvent,
  previewEnabled,
  updatePreviewEvent,
} from "@/lib/preview-events";
import { deletePreviewPhoto, deletePreviewPhotosForEvent } from "@/lib/preview-photos";
import { plainError } from "@/lib/errors";

export type FormState = { error?: string; saved?: boolean; atLiveLimit?: boolean; checkoutEventId?: string } | undefined;

const KINDS: EventKind[] = ["wedding", "church", "party", "birthday", "corporate", "festival", "other"];

function readEventFields(form: FormData) {
  const name = String(form.get("name") ?? "").trim();
  const hostName = String(form.get("host_name") ?? "").trim();
  const kindRaw = String(form.get("kind") ?? "other");
  const kind = (KINDS.includes(kindRaw as EventKind) ? kindRaw : "other") as EventKind;
  const eventDate = String(form.get("event_date") ?? "").trim() || null;
  const venue = String(form.get("venue") ?? "").trim() || null;
  const joinMode: JoinMode = form.get("join_mode") === "open" ? "open" : "approval";
  const retention = Math.min(365, Math.max(1, Number(form.get("face_retention_days") ?? 30) || 30));
  const guestsRaw = String(form.get("expected_guests") ?? "");
  const expectedGuests = EXPECTED_GUESTS.some((g) => g.value === guestsRaw) ? (guestsRaw as ExpectedGuests) : null;
  return { name, hostName, kind, eventDate, venue, joinMode, retention, expectedGuests };
}

export async function createEvent(_: FormState, form: FormData): Promise<FormState> {
  const f = readEventFields(form);
  if (f.name.length < 2) return { error: "Give the event a name, for example “Tolu & Femi’s wedding”." };
  if (!f.expectedGuests) return { error: "Choose roughly how many guests you're expecting." };
  if (form.get("guests_told") !== "on") {
    return { error: "Confirm that guests will be told photos are shared with face matching." };
  }

  const { supabase, user } = await getUser();
  if (!user) {
    if (!previewEnabled()) return { error: "Sign in again to create an event." };
    const event = await createPreviewEvent(f);
    redirect(`/events/${event.id}?tab=photos`);
  }
  if (!isEmailVerified(user)) {
    return { error: "Confirm your email before creating an event. Check your inbox for the Ancular link." };
  }

  // An event admin can create the event on the account of the team they're on.
  const ownerRaw = String(form.get("owner") ?? "");
  let ownerId = user.id;
  if (ownerRaw && ownerRaw !== user.id) {
    const { data: role } = await supabase.rpc("team_role", { p_owner: ownerRaw });
    if (role !== "event_admin") return { error: "You can't create events for that team." };
    ownerId = ownerRaw;
  }

  // The database decides what covers the event: the free trial, the host's plan,
  // or nothing yet (then the host unlocks it with an Event pass).
  const { data, error } = await supabase
    .from("events")
    .insert({
      owner_id: ownerId,
      created_by: user.id,
      name: f.name,
      host_name: f.hostName || null,
      kind: f.kind,
      event_date: f.eventDate,
      venue: f.venue,
      join_mode: f.joinMode,
      face_retention_days: f.retention,
      expected_guests: f.expectedGuests,
      // New events match faces with Amazon Rekognition when it's set up.
      ...(rekognitionEnabled() ? { face_model: "v3" } : {}),
    })
    .select("id, plan")
    .single();

  if (error || !data) return { error: plainError(error?.message, "Could not create the event. Try again.") };
  // Nothing covers it (trial used, no plan or plan's events used): it needs an Event pass, paid now.
  if (data.plan === "free") {
    // A team's plan with this month's events used up: the owner decides, not the member.
    if (ownerId !== user.id) {
      await supabase.from("events").delete().eq("id", data.id);
      return { error: "Your team has used this month's events on its plan. Ask the account owner to upgrade or buy an Event pass." };
    }
    return { checkoutEventId: data.id as string };
  }
  redirect(`/events/${data.id}?tab=photos`);
}

export async function updateEvent(eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const f = readEventFields(form);
  if (f.name.length < 2) return { error: "The event needs a name." };

  const { supabase, user } = await getUser();
  if (!user) {
    if (!previewEnabled()) return { error: "Sign in again to save this event." };
    const updated = await updatePreviewEvent(eventId, f);
    if (!updated) return { error: "This event isn't on this computer anymore." };
    revalidatePath(`/events/${eventId}`);
    return { saved: true };
  }

  const { data: saved, error } = await supabase
    .from("events")
    .update({
      name: f.name,
      host_name: f.hostName || null,
      kind: f.kind,
      event_date: f.eventDate,
      venue: f.venue,
      join_mode: f.joinMode,
      face_retention_days: f.retention,
      ...(f.expectedGuests ? { expected_guests: f.expectedGuests } : {}),
    })
    .eq("id", eventId)
    .select("id");

  if (error) return { error: plainError(error.message, "Could not save this event. Try again.") };
  if (!saved?.length) return { error: "Only the account owner or an event admin can change this event." };
  revalidatePath(`/events/${eventId}`);
  return { saved: true };
}

export async function decideGuest(eventId: string, userId: string, decision: "approved" | "declined") {
  const { supabase } = await getUser();
  await supabase
    .from("event_members")
    .update({ status: decision, decided_at: new Date().toISOString() })
    .eq("event_id", eventId)
    .eq("user_id", userId)
    .eq("role", "guest");
  revalidatePath(`/events/${eventId}`);
}

export async function approveAllPending(eventId: string) {
  const { supabase } = await getUser();
  await supabase
    .from("event_members")
    .update({ status: "approved", decided_at: new Date().toISOString() })
    .eq("event_id", eventId)
    .eq("status", "pending")
    .eq("role", "guest");
  revalidatePath(`/events/${eventId}`);
}

export async function removeGuest(eventId: string, userId: string) {
  const { supabase } = await getUser();
  await supabase.from("event_members").delete().eq("event_id", eventId).eq("user_id", userId).eq("role", "guest");
  revalidatePath(`/events/${eventId}`);
}

export async function deleteEvent(eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  const preview = !user && previewEnabled() ? await getPreviewEvent(eventId) : null;
  const { data: remote } = user
    ? await supabase.from("events").select("id, name, owner_id").eq("id", eventId).single()
    : { data: null };
  const event = preview ?? remote;
  let mayDelete = !!preview;
  if (user && remote) {
    const { data: role } = await supabase.rpc("team_role", { p_owner: remote.owner_id });
    mayDelete = role === "owner" || role === "event_admin";
  }
  if (!event || !mayDelete) {
    return { error: "Only the account owner or an event admin can delete this event." };
  }
  if (String(form.get("confirm_name") ?? "").trim() !== event.name) {
    return { error: "Type the event name exactly to confirm." };
  }

  if (preview) {
    await deletePreviewPhotosForEvent(eventId);
    await deletePreviewEvent(eventId);
    redirect("/dashboard");
  }

  // Face data held by AWS first, then photos (storage), then the database rows.
  if (rekognitionEnabled()) {
    try {
      await deleteCollection(eventId);
    } catch {
      return { error: "Couldn't delete the face data. Try again." };
    }
  }
  // Face codes and matches in the database cascade with the event.
  try {
    await deletePrefix(eventPrefix(eventId));
  } catch {
    return { error: "Couldn't delete the photo files. Try again." };
  }
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) return { error: plainError(error.message, "Could not delete this event. Try again.") };
  redirect("/dashboard");
}

/** AWS face ids for these photos, read before the rows cascade away. */
async function rekognitionFaceIds(supabase: Awaited<ReturnType<typeof getUser>>["supabase"], photoIds: string[]) {
  if (!rekognitionEnabled() || photoIds.length === 0) return [];
  const { data } = await supabase
    .from("faces")
    .select("photo_id, rk_face_id")
    .in("photo_id", photoIds)
    .not("rk_face_id", "is", null);
  return (data ?? []).map((f) => ({ photoId: f.photo_id as string, faceId: f.rk_face_id as string }));
}

/** Only the faces of photos that were actually deleted (row level security may refuse some). */
const facesOf = (faces: { photoId: string; faceId: string }[], gone: string[]) => {
  const set = new Set(gone);
  return faces.filter((f) => set.has(f.photoId)).map((f) => f.faceId);
};

/** Delete many photos at once (host only; row level security refuses anyone else). */
export async function deletePhotos(eventId: string, photoIds: string[]): Promise<{ deleted: number; error?: string }> {
  const ids = [...new Set(photoIds)].slice(0, 1000);
  if (ids.length === 0) return { deleted: 0 };
  const { supabase, user } = await getUser();
  if (!user && previewEnabled()) {
    let deleted = 0;
    for (const id of ids) if (await deletePreviewPhoto(eventId, id)) deleted++;
    revalidatePath(`/events/${eventId}`);
    return { deleted };
  }
  const rkIds = await rekognitionFaceIds(supabase, ids);
  const { data, error } = await supabase
    .from("photos")
    .delete()
    .eq("event_id", eventId)
    .in("id", ids)
    .select("id");
  if (error) return { deleted: 0, error: "Couldn't delete those photos. Try again." };
  const gone = (data ?? []).map((row) => row.id as string);
  const goneFaces = facesOf(rkIds, gone);
  if (goneFaces.length) await deleteFaces(eventId, goneFaces).catch(() => undefined);
  // Remove the files in small batches so one slow request doesn't hold up the rest.
  for (let i = 0; i < gone.length; i += 10) {
    await Promise.all(
      gone.slice(i, i + 10).map((id) => deletePrefix(`${eventPrefix(eventId)}${id}/`).catch(() => undefined))
    );
  }
  revalidatePath(`/events/${eventId}`);
  return { deleted: gone.length };
}

export async function deletePhoto(eventId: string, photoId: string) {
  const { supabase, user } = await getUser();
  if (!user && previewEnabled()) {
    await deletePreviewPhoto(eventId, photoId);
    revalidatePath(`/events/${eventId}`);
    return;
  }
  const rkIds = await rekognitionFaceIds(supabase, [photoId]);
  const { data } = await supabase.from("photos").delete().eq("id", photoId).eq("event_id", eventId).select("id");
  // Only clean up files and faces if the row was really ours to delete.
  if (data?.length) {
    const faces = facesOf(rkIds, [photoId]);
    if (faces.length) await deleteFaces(eventId, faces).catch(() => undefined);
    await deletePrefix(`${eventPrefix(eventId)}${photoId}/`).catch(() => undefined);
  }
  revalidatePath(`/events/${eventId}`);
}

/** Branding and the "photos coming soon" switch. Files are uploaded from the browser first. */
export async function updateBranding(eventId: string, _: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in again to save branding." };

  const path = (key: string) => {
    const v = String(form.get(key) ?? "").trim();
    if (!v) return null;
    const ok = v.startsWith(`${eventId}/`) || v.startsWith(`/brand/${eventId}/`);
    return ok && v.length <= 300 && !v.includes("..") ? v : undefined;
  };
  const logo = path("brand_logo_path");
  const cover = path("brand_cover_path");
  if (logo === undefined || cover === undefined) return { error: "That file didn't upload properly. Try again." };

  const colorRaw = String(form.get("brand_color") ?? "").trim();
  const color = form.get("use_color") === "on" && /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : null;
  const message = String(form.get("brand_message") ?? "").trim().slice(0, 280) || null;
  const photosLive = form.get("hold_photos") !== "on";

  // Only touch the fields this form sends (logo and colour now live on the organisation profile).
  const update: Record<string, unknown> = { brand_cover_path: cover, brand_message: message, photos_live: photosLive };
  if (form.has("brand_logo_path")) update.brand_logo_path = logo;
  if (form.has("use_color") || form.has("brand_color")) update.brand_color = color;
  const { data: before } = await supabase.from("events").select("photos_live").eq("id", eventId).maybeSingle();
  const { error } = await supabase.from("events").update(update).eq("id", eventId);

  if (error) return { error: plainError(error.message, "Could not save branding. Try again.") };
  // Unticking "Hold photos" is the moment everything goes live: email the guests (once).
  if (before && before.photos_live === false && photosLive) {
    const { notifyGuestsPhotosReady } = await import("@/lib/notify-guests");
    await notifyGuestsPhotosReady(eventId).catch(() => undefined);
  }
  revalidatePath(`/events/${eventId}`);
  return { saved: true };
}

/** Host presses "Email guests": tell everyone who joined that the photos are ready. */
export async function emailGuestsPhotosReady(eventId: string): Promise<{ error?: string; sent?: number }> {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Sign in again to continue." };
  const { data: isHost } = await supabase.rpc("is_event_host", { p_event: eventId });
  if (!isHost) return { error: "Only the event's host can do this." };
  const { notifyGuestsPhotosReady } = await import("@/lib/notify-guests");
  const res = await notifyGuestsPhotosReady(eventId);
  revalidatePath(`/events/${eventId}`);
  if (res.already) return { error: "Guests have already been emailed." };
  return res.error ? { error: res.error } : { sent: res.sent };
}
