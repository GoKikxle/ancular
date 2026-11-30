import { NextResponse } from "next/server";
import { deleteCollection, rekognitionEnabled } from "@/lib/rekognition";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Daily (vercel.json): delete the AWS face data of v3 events past their retention period,
 * matching what purge_expired_face_data() does for the database.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  if (!rekognitionEnabled()) return NextResponse.json({ skipped: true });

  const admin = createAdminClient();
  const { data: events } = await admin
    .from("events")
    .select("id, event_date, created_at, face_retention_days")
    .eq("face_model", "v3");
  let purged = 0;
  for (const e of events ?? []) {
    const { data: last } = await admin
      .from("photos")
      .select("created_at")
      .eq("event_id", e.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const start = Math.max(
      new Date(e.event_date ?? e.created_at).getTime(),
      last ? new Date(last.created_at).getTime() : 0
    );
    if (start + e.face_retention_days * 86400000 < Date.now()) {
      await deleteCollection(e.id);
      await admin.from("faces").delete().eq("event_id", e.id).not("rk_face_id", "is", null);
      purged++;
    }
  }
  return NextResponse.json({ purged });
}
