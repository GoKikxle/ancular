import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { esc, sendBatch, type OutgoingEmail } from "@/lib/email";
import { siteUrl } from "@/lib/events";

/**
 * Email for the two notifications that also go by email: guest requests and plan endings.
 * Skips anyone who turned these off in Settings. `admin` must be the service-role client.
 */
export async function emailNotification(
  admin: SupabaseClient,
  userIds: string[],
  n: { title: string; body: string | null; href: string | null; cta: string },
): Promise<{ sent: number; error?: string }> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return { sent: 0 };
  const { data: off } = await admin.from("notification_settings").select("user_id").in("user_id", ids).eq("emails", false);
  const muted = new Set((off ?? []).map((r) => r.user_id as string));

  const emails: OutgoingEmail[] = [];
  for (const id of ids) {
    if (muted.has(id)) continue;
    const { data } = await admin.auth.admin.getUserById(id);
    const to = data.user?.email;
    if (!to) continue;
    emails.push(build(to, n));
  }
  return emails.length ? sendBatch(emails) : { sent: 0 };
}

function build(to: string, n: { title: string; body: string | null; href: string | null; cta: string }): OutgoingEmail {
  const link = `${siteUrl()}${n.href ?? "/dashboard"}`;
  const prefs = `${siteUrl()}/settings`;
  const html = `<!doctype html><html><head><meta name="color-scheme" content="light only"></head><body style="margin:0;background:#f4f4f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#0f0d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:4px">
<tr><td style="padding:32px 32px 8px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:600;letter-spacing:-0.01em">${esc(n.title)}</h1>
${n.body ? `<p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:#4a4752">${esc(n.body)}</p>` : ""}
<a href="${esc(link)}" style="display:inline-block;background:#0f0d14;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 20px;border-radius:4px">${esc(n.cta)}</a>
</td></tr>
<tr><td style="padding:28px 32px 32px;font-size:12px;line-height:1.5;color:#8a8790">
You can turn these emails off in <a href="${esc(prefs)}" style="color:#8a8790">Settings</a>.
</td></tr></table>
<p style="font-size:12px;color:#8a8790;margin:16px 0 0">Ancular · Private photo finding for events</p>
</td></tr></table></body></html>`;
  const text = `${n.title}\n\n${n.body ? n.body + "\n\n" : ""}${n.cta}: ${link}\n\nTurn these emails off in Settings: ${prefs}`;
  return { to, subject: n.title, html, text };
}
