import { NextResponse } from "next/server";
import { deletePrefix, libraryPrefix } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

const DAYS = 30;

/**
 * Daily (vercel.json): delete library photos that have been in Trash for 30 days, and
 * their files. Copies already added to events are separate and stay in those events.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - DAYS * 86400000).toISOString();
  let purged = 0;
  for (let round = 0; round < 20; round++) {
    const { data: rows } = await admin
      .from("library_photos")
      .select("id, owner_id")
      .lt("deleted_at", cutoff)
      .limit(200);
    if (!rows?.length) break;
    for (let i = 0; i < rows.length; i += 10) {
      await Promise.all(rows.slice(i, i + 10).map((r) => deletePrefix(libraryPrefix(r.owner_id, r.id)).catch(() => undefined)));
    }
    await admin.from("library_photos").delete().in("id", rows.map((r) => r.id));
    purged += rows.length;
  }
  // Uploads that never finished (closed tab, lost connection) after a day.
  const stale = new Date(Date.now() - 86400000).toISOString();
  const { data: stuck } = await admin.from("library_photos").select("id, owner_id").neq("status", "ready").lt("created_at", stale).limit(500);
  for (const r of stuck ?? []) await deletePrefix(libraryPrefix(r.owner_id, r.id)).catch(() => undefined);
  if (stuck?.length) await admin.from("library_photos").delete().in("id", stuck.map((r) => r.id));
  return NextResponse.json({ purged, cleared: stuck?.length ?? 0 });
}
