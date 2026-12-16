import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { LIBRARY_OWNER_COOKIE, loadLibrary, pickLibraryOwner } from "@/lib/library-server";
import { getUser } from "@/lib/supabase/server";

/**
 * A library: collections, albums, photos, events and storage used. The user's own, or the
 * library of a team they're on (?owner=, or the last one they chose).
 */
export async function GET(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const jar = await cookies();
  const raw = new URL(request.url).searchParams.get("owner") ?? jar.get(LIBRARY_OWNER_COOKIE)?.value ?? null;
  const asked = raw === "self" ? user.id : raw;
  const { owner, teams } = await pickLibraryOwner(supabase, user.id, asked);
  const state = await loadLibrary(supabase, owner.id);
  return NextResponse.json(
    { ...state, owner, teams },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
