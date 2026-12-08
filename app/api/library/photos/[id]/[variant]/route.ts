import { NextResponse } from "next/server";
import { libraryKey, signDownload, type LibraryVariant } from "@/lib/storage";
import { getUser } from "@/lib/supabase/server";

const SIZES: LibraryVariant[] = ["original", "preview", "thumb"];

/** View or download one of your library photos. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; variant: string }> }) {
  const { id, variant } = await params;
  if (!SIZES.includes(variant as LibraryVariant)) return NextResponse.json({ error: "Unknown size" }, { status: 400 });
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again to view photos." }, { status: 401 });
  const { data: photo } = await supabase.from("library_photos").select("id, owner_id, original_name").eq("id", id).maybeSingle();
  if (!photo) return NextResponse.json({ error: "That photo isn't available." }, { status: 404 });
  const download = new URL(request.url).searchParams.has("download");
  try {
    const url = await signDownload(
      libraryKey(photo.owner_id, photo.id, variant as LibraryVariant),
      download ? (photo.original_name ?? `${photo.id.slice(0, 8)}.jpg`).replace(/"/g, "") : undefined
    );
    const res = NextResponse.redirect(url, 302);
    res.headers.set("Cache-Control", "private, max-age=300");
    return res;
  } catch {
    return NextResponse.json({ error: "That photo isn't available right now." }, { status: 500 });
  }
}
