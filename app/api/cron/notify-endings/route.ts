import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { emailNotification } from "@/lib/notify-email";

export const maxDuration = 120;

type Ending = { user_id: string; kind: string; title: string; body: string; href: string };

/**
 * Daily (vercel.json): plans ending within 3 days (and the day before), and free trials ending tomorrow.
 * The database adds each notification once; we email the same people unless they turned emails off.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("notify_endings");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []) as Ending[];
  let sent = 0;
  for (const r of rows) {
    const res = await emailNotification(admin, [r.user_id], {
      title: r.title,
      body: r.body,
      href: r.href,
      cta: r.kind === "trial_ending" ? "Open your event" : "Choose a plan",
    });
    sent += res.sent;
  }
  return NextResponse.json({ notified: rows.length, emailed: sent });
}
