"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { createAdminClient, getUser } from "@/lib/supabase/server";

async function requireAdmin() {
  const { user, emailVerified } = await getUser();
  return !!user && emailVerified && isAdmin(user.email);
}

/** Approve or decline an organisation's verification request. */
export async function decideVerification(
  userId: string,
  decision: "approved" | "declined",
  note: string
): Promise<{ error?: string }> {
  if (!(await requireAdmin())) return { error: "Only Ancular admins can do this." };
  if (decision === "approved") {
    const { data: plan } = await createAdminClient().rpc("host_active_plan", { p_user: userId });
    if (!plan || plan === "free") return { error: "They're not on a paid plan. Verification needs Pro, Premium or Enterprise." };
  }
  const { error } = await createAdminClient()
    .from("organiser_verifications")
    .update({ status: decision, decided_at: new Date().toISOString(), note: note.trim() || null })
    .eq("user_id", userId);
  if (error) {
    return {
      error: error.message.includes("name_lock")
        ? "Another organisation is already verified with this name."
        : error.message,
    };
  }
  revalidatePath("/admin");
  return {};
}

/** Take a badge away. The organiser can ask again. */
export async function removeVerification(userId: string) {
  if (!(await requireAdmin())) return;
  await createAdminClient()
    .from("organiser_verifications")
    .update({ status: "declined", decided_at: new Date().toISOString() })
    .eq("user_id", userId);
  revalidatePath("/admin");
}

/** Switch an event to Amazon Rekognition matching. Existing guest matches are cleared. */
export async function moveEventToRekognition(inviteCode: string): Promise<{ eventId?: string; error?: string }> {
  if (!(await requireAdmin())) return { error: "Only Ancular admins can do this." };
  const { rekognitionEnabled } = await import("@/lib/rekognition");
  if (!rekognitionEnabled()) return { error: "AWS isn't set up yet (missing keys)." };
  const admin = createAdminClient();
  const { data: ev } = await admin
    .from("events")
    .select("id, face_model")
    .eq("invite_code", inviteCode.trim().toUpperCase())
    .maybeSingle();
  if (!ev) return { error: "No event has that invite code." };
  if (ev.face_model !== "v3") {
    const { error } = await admin.from("events").update({ face_model: "v3" }).eq("id", ev.id);
    if (error) return { error: error.message };
    // Old in-browser face codes and matches don't apply to the new matching.
    await admin.from("faces").delete().eq("event_id", ev.id).is("rk_face_id", null);
    await admin.from("photo_matches").delete().eq("event_id", ev.id).eq("confirmed", false);
  }
  return { eventId: ev.id };
}
