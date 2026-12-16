import type { Metadata } from "next";
import Link from "next/link";
import { createAdminClient, getUser } from "@/lib/supabase/server";
import { ROLE_HELP, ROLE_LABEL, isTeamRole } from "@/lib/team";
import { JoinButton } from "./JoinButton";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };

type Info = { owner_name: string; role: string; email: string; expired: boolean; accepted: boolean };

export default async function JoinTeamPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const here = `/team/join?token=${encodeURIComponent(token)}`;

  let info: Info | null = null;
  if (/^[a-f0-9]{32,80}$/.test(token)) {
    const { data } = await createAdminClient().rpc("team_invite_info", { p_token: token });
    info = ((Array.isArray(data) ? data[0] : data) as Info | undefined) ?? null;
  }

  if (!info || !isTeamRole(info.role)) {
    return (
      <>
        <h1 className="lp-h2">This invite link isn&apos;t valid</h1>
        <p className="lp-lead mt-5">Check you opened the whole link from the email, or ask for a new invite.</p>
      </>
    );
  }

  const { user } = await getUser();
  const signedInAs = user?.email?.toLowerCase() ?? null;
  const rightAccount = signedInAs === info.email.toLowerCase();

  return (
    <>
      <h1 className="lp-h2">Join {info.owner_name} on Ancular</h1>
      <p className="lp-lead mt-5">
        You&apos;re invited as <strong>{ROLE_LABEL[info.role]}</strong>. {ROLE_HELP[info.role]}
      </p>

      <div className="mt-10">
        {info.accepted ? (
          <p className="t-ui rounded-[4px] bg-fill px-3 py-2.5">
            This invite has been used.{" "}
            <Link href="/dashboard" className="font-semibold underline underline-offset-4">
              Go to your dashboard
            </Link>
          </p>
        ) : info.expired ? (
          <p className="t-ui rounded-[4px] bg-fill px-3 py-2.5">This invite has expired. Ask {info.owner_name} to send a new one.</p>
        ) : !user ? (
          <div className="space-y-3">
            <p className="t-item-sub">Use {info.email} to sign up or sign in, then you&apos;ll join the team.</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/signup?next=${encodeURIComponent(here)}`} className="btn btn-primary btn-lg">
                Create an account
              </Link>
              <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn-quiet btn-lg">
                Sign in
              </Link>
            </div>
          </div>
        ) : rightAccount ? (
          <JoinButton token={token} />
        ) : (
          <div className="space-y-3">
            <p className="t-ui rounded-[4px] bg-fill px-3 py-2.5">
              This invite is for {info.email}, but you&apos;re signed in as {signedInAs}. Sign out, then sign in or sign up
              with {info.email}.
            </p>
            <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn-quiet">
              Use another account
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
