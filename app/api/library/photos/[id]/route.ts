import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";

/** Mark a library photo ready once its files are uploaded, or failed. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { status?: string };
  const status = body.status === "failed" ? "failed" : "ready";
  const { error } = await supabase.from("library_photos").update({ status }).eq("id", id).eq("status", "uploading");
  if (error) return NextResponse.json({ error: "Couldn't save that photo." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
