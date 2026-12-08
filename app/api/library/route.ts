import { NextResponse } from "next/server";
import { loadLibrary } from "@/lib/library-server";
import { getUser } from "@/lib/supabase/server";

/** The signed-in host's library: collections, albums, photos, events and storage used. */
export async function GET() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const state = await loadLibrary(supabase, user.id);
  return NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
}
