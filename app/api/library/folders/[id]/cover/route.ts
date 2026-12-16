import { NextResponse } from "next/server";
import { libraryCoverKey, signDownload, signUpload } from "@/lib/storage";
import { getUser } from "@/lib/supabase/server";

async function owned(id: string) {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const { data } = await supabase.from("library_folders").select("id, owner_id").eq("id", id).maybeSingle();
  return data ? { ownerId: data.owner_id as string } : null;
}

/** An upload URL for an album's own cover image. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await owned(id);
  if (!f) return NextResponse.json({ error: "Album not found." }, { status: 404 });
  // Only someone who may change the album (owner, event admin, or the contributor who made it).
  const { supabase } = await getUser();
  const { data: mine } = await supabase.from("library_folders").update({ updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (!mine?.length) return NextResponse.json({ error: "You can't change this album." }, { status: 403 });
  const upload = await signUpload(libraryCoverKey(f.ownerId, id), "image/jpeg");
  return NextResponse.json({ upload, src: `/api/library/folders/${id}/cover?v=${Date.now()}` });
}

/** The album's uploaded cover image. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await owned(id);
  if (!f) return NextResponse.json({ error: "Not found." }, { status: 404 });
  try {
    const res = NextResponse.redirect(await signDownload(libraryCoverKey(f.ownerId, id)), 302);
    res.headers.set("Cache-Control", "private, max-age=300");
    return res;
  } catch {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
}
