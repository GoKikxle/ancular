import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { needsWelcome } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  if (!code || searchParams.get("error")) {
    return NextResponse.redirect(`${origin}/login?error=link&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=link&next=${encodeURIComponent(next)}`);
  }
  // First time with Google: one short step for the 18+ and marketing choices.
  if (needsWelcome(data.user)) {
    return NextResponse.redirect(`${origin}/welcome?next=${encodeURIComponent(next)}`);
  }
  return NextResponse.redirect(`${origin}${next}`);
}
