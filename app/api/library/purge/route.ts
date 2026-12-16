import { NextResponse } from "next/server";
import { deletePrefix, libraryPrefix } from "@/lib/storage";
import { getUser } from "@/lib/supabase/server";

/** Delete library photos for good (from Trash). Copies already in events stay there. */
export async function POST(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
  const ids = [...new Set(body.ids ?? [])].slice(0, 1000);
  if (!ids.length) return NextResponse.json({ deleted: 0 });
  const { data, error } = await supabase.from("library_photos").delete().in("id", ids).select("id, owner_id");
  if (error) return NextResponse.json({ error: "Couldn't delete those photos. Try again." }, { status: 400 });
  const gone = (data ?? []) as { id: string; owner_id: string }[];
  for (let i = 0; i < gone.length; i += 10) {
    await Promise.all(gone.slice(i, i + 10).map((r) => deletePrefix(libraryPrefix(r.owner_id, r.id)).catch(() => undefined)));
  }
  return NextResponse.json({ deleted: gone.length });
}
