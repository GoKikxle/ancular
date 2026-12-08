import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isLinkType, nextFromLink } from "@/lib/email-link";

/** Uses the one-time token from an email link and signs the person in, in this browser. */
export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const form = await request.formData();
  const tokenHash = String(form.get("token_hash") ?? "");
  const type = form.get("type");
  const next = nextFromLink(String(form.get("next") ?? ""), null);

  if (!tokenHash || !isLinkType(type)) {
    return NextResponse.redirect(`${origin}/login?error=link&next=${encodeURIComponent(next)}`, 303);
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=link&next=${encodeURIComponent(next)}`, 303);
  }
  return NextResponse.redirect(`${origin}${next}`, 303);
}
