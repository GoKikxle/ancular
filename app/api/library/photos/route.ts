import { NextResponse } from "next/server";
import { isEmailVerified } from "@/lib/auth";
import { formatBytes } from "@/lib/library";
import { photoFileError } from "@/lib/limits";
import { LIBRARY_VARIANTS, libraryKey, signUpload } from "@/lib/storage";
import { getUser } from "@/lib/supabase/server";

/**
 * Start uploading one photo into an album: checks storage left, creates the record and
 * returns upload URLs for the original, preview, thumbnail and face-finding copy.
 */
export async function POST(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again to upload." }, { status: 401 });
  if (!isEmailVerified(user)) return NextResponse.json({ error: "Confirm your email before uploading photos." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as {
    albumId?: string;
    name?: string;
    width?: number;
    height?: number;
    bytes?: number;
    originalType?: string;
    owner?: string;
  };
  const bytes = Math.max(0, Number(body.bytes) || 0);
  const fileError = bytes ? photoFileError(bytes) : null;
  if (fileError) return NextResponse.json({ error: fileError }, { status: 413 });

  const { data: album } = await supabase.from("library_folders").select("id, parent_id, owner_id").eq("id", body.albumId ?? "").maybeSingle();
  if (!album || !album.parent_id) return NextResponse.json({ error: "Choose an album to upload into." }, { status: 400 });
  // The album decides whose library this goes into: the user's own, or their team's.
  const ownerId = album.owner_id as string;
  if (ownerId !== user.id) {
    const { data: role } = await supabase.rpc("team_role", { p_owner: ownerId });
    if (role !== "contributor" && role !== "event_admin") {
      return NextResponse.json({ error: "You can't upload to this library." }, { status: 403 });
    }
  }

  const [{ data: used }, { data: quota }] = await Promise.all([
    supabase.rpc("library_usage_for", { p_owner: ownerId }),
    supabase.rpc("library_quota_for", { p_owner: ownerId }),
  ]);
  if (!Number(quota)) {
    return NextResponse.json(
      { error: "The photo library comes with Pro, Premium and Enterprise. Choose a plan in Settings to upload.", code: "library_plan" },
      { status: 403 }
    );
  }
  if (Number(used) + bytes > Number(quota)) {
    return NextResponse.json(
      { error: `Your library is full (${formatBytes(Number(quota))}). Empty Trash or upgrade your plan to add more.`, code: "library_full" },
      { status: 403 }
    );
  }

  const { data: photo, error } = await supabase
    .from("library_photos")
    .insert({
      owner_id: ownerId,
      folder_id: album.id,
      original_name: body.name?.slice(0, 200) ?? null,
      width: body.width ?? null,
      height: body.height ?? null,
      bytes,
    })
    .select("id")
    .single();
  if (error || !photo) return NextResponse.json({ error: "The upload failed. Try again." }, { status: 400 });

  try {
    const uploads = Object.fromEntries(
      await Promise.all(
        LIBRARY_VARIANTS.map(async (v) => {
          const type = v === "original" && body.originalType ? body.originalType : "image/jpeg";
          return [v, await signUpload(libraryKey(ownerId, photo.id, v), type)] as const;
        })
      )
    );
    return NextResponse.json({ photoId: photo.id, uploads });
  } catch {
    await supabase.from("library_photos").update({ status: "failed" }).eq("id", photo.id);
    return NextResponse.json({ error: "The upload failed. Try again." }, { status: 500 });
  }
}
