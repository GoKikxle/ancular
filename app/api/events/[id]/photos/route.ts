import { NextResponse } from "next/server";
import { isEmailVerified } from "@/lib/auth";
import { getUser } from "@/lib/supabase/server";
import { getPreviewEvent, previewEnabled } from "@/lib/preview-events";
import { createPreviewPhoto } from "@/lib/preview-photos";
import { VARIANTS, photoKey, signUpload } from "@/lib/storage";
import { plainError } from "@/lib/errors";
import { photoFileError } from "@/lib/limits";
import { readEventPlanState, type EventPlanState } from "@/lib/plan-state";
import { PLAN_NAMES, n } from "@/lib/plans";

/**
 * Start uploading one photo: creates the photo record (hosts only, enforced by RLS)
 * and returns short-lived upload URLs for the original, preview and thumbnail.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const { supabase, user } = await getUser();

  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    width?: number;
    height?: number;
    bytes?: number;
    originalType?: string;
  };

  if (body.bytes) {
    const fileError = photoFileError(body.bytes);
    if (fileError) return NextResponse.json({ error: fileError }, { status: 413 });
  }

  if (user && !isEmailVerified(user)) {
    return NextResponse.json({ error: "Confirm your email before uploading photos." }, { status: 403 });
  }

  if (!user) {
    if (!previewEnabled() || !(await getPreviewEvent(eventId))) {
      return NextResponse.json({ error: "Sign in again to upload." }, { status: 401 });
    }
    const photo = await createPreviewPhoto({
      eventId,
      name: body.name?.slice(0, 200) ?? null,
      width: body.width ?? null,
      height: body.height ?? null,
    });
    const uploads = Object.fromEntries(
      VARIANTS.map((variant) => {
        const type = variant === "original" && body.originalType ? body.originalType : "image/jpeg";
        return [
          variant,
          {
            url: `/api/events/${eventId}/photos/${photo.id}/${variant}`,
            headers: { "Content-Type": type },
          },
        ] as const;
      })
    );
    return NextResponse.json({ photoId: photo.id, uploads, local: true });
  }

  // The database enforces these limits too; checking first gives a clearer message.
  const state = await readEventPlanState(supabase, eventId);
  const blocked = state ? uploadBlock(state) : null;
  if (blocked) return NextResponse.json({ error: blocked.error, code: blocked.code }, { status: 403 });

  const { data: photo, error } = await supabase
    .from("photos")
    .insert({
      event_id: eventId,
      uploaded_by: user.id,
      original_name: body.name?.slice(0, 200) ?? null,
      width: body.width ?? null,
      height: body.height ?? null,
      bytes: body.bytes ?? null,
    })
    .select("id")
    .single();

  if (error || !photo) {
    const status = error?.code === "42501" ? 403 : 400;
    return NextResponse.json(
      {
        error:
          status === 403
            ? "Only hosts can add photos to this event."
            : plainError(error?.message, "The upload failed. Try again."),
      },
      { status }
    );
  }

  try {
    const uploads = Object.fromEntries(
      await Promise.all(
        VARIANTS.map(async (variant) => {
          const type = variant === "original" && body.originalType ? body.originalType : "image/jpeg";
          return [variant, await signUpload(photoKey(eventId, photo.id, variant), type)] as const;
        })
      )
    );
    return NextResponse.json({ photoId: photo.id, uploads });
  } catch {
    await supabase.from("photos").update({ status: "failed" }).eq("id", photo.id);
    return NextResponse.json(
      { error: "The upload failed. Try again." },
      { status: 500 }
    );
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: eventId } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ allowance: null });
  const state = await readEventPlanState(supabase, eventId);
  if (!state) return NextResponse.json({ allowance: null });
  const left = Math.max(0, state.uploadsLimit - state.uploadsUsed);
  return NextResponse.json({
    allowance: `${planLabel(state)} · ${n(left)} of ${n(state.uploadsLimit)} uploads left`,
    plan: state,
  });
}

function planLabel(s: EventPlanState) {
  if (s.eventPlan === "trial") return "Free trial";
  if (s.eventPlan === "pass") return "Event pass";
  if (s.eventPlan === "sub") return PLAN_NAMES[s.hostPlan];
  if (s.eventPlan === "legacy") return "Beta event";
  return "Not unlocked";
}

/** Why a host can't add another photo to this event right now, if they can't. */
function uploadBlock(s: EventPlanState): { error: string; code: string } | null {
  if (s.eventPlan === "free") {
    return { error: "Unlock this event with an Event pass or a plan to add photos.", code: "event_locked" };
  }
  if (s.uploadsLimit === 0) {
    if (s.eventPlan === "trial") {
      return { error: "Your free trial has ended. Unlock this event to add more photos.", code: "trial_over" };
    }
    return { error: "Your plan has ended. Choose a plan in Settings to add photos.", code: "plan_ended" };
  }
  if (s.uploadsUsed >= s.uploadsLimit) {
    return { error: `This event has used its ${n(s.uploadsLimit)} uploads.`, code: "event_limit" };
  }
  if (s.eventPlan === "sub" && s.scansLimit !== null && s.scansUsed >= Math.floor(s.scansLimit * 1.1)) {
    return {
      error: "This month's face scans are used up. Add 5,000 more in Settings, or upgrade your plan.",
      code: "scan_limit",
    };
  }
  return null;
}
