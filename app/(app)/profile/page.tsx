import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { loadOrgProfile } from "@/lib/org-profile";
import { readHostPlanState } from "@/lib/plan-state";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { VerificationSection } from "@/components/profile/VerificationSection";
import { TeamPanel } from "@/components/team/TeamPanel";
import Link from "next/link";
import { TEAM_SEATS, loadMyTeams, loadPendingInvites, loadTeam } from "@/lib/team";
import { PendingInvites } from "@/components/team/PendingInvites";

export const metadata: Metadata = { title: "Organisation profile" };

function Section({ id, n, title, sub, done, children }: { id?: string; n: number; title: string; sub: string; done: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 grid gap-4 border-t border-hairline py-8 md:grid-cols-[1fr_2fr] md:gap-10 md:py-10">
      <div>
        <p className="t-meta">
          {String(n).padStart(2, "0")} {done ? "· Done" : ""}
        </p>
        <h2 className="t-title mt-1">{title}</h2>
        <p className="t-item-sub mt-2 max-w-xs">{sub}</p>
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  );
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: tabParam } = await searchParams;
  const tab = tabParam === "team" ? "team" : "profile";
  const { supabase, user } = await getUser();
  if (!user) redirect("/login?next=/profile");
  const [{ profile, verification, steps }, host] = await Promise.all([
    loadOrgProfile(supabase, user.id),
    readHostPlanState(supabase),
  ]);

  const seats = TEAM_SEATS[host.plan] ?? 0;
  const tabs = (
    <nav className="mt-8 flex gap-1.5" aria-label="Organisation">
      {[
        { id: "profile", label: "Profile", href: "/profile" },
        { id: "team", label: "Team", href: "/profile?tab=team" },
      ].map((t) => (
        <Link key={t.id} href={t.href} aria-current={tab === t.id ? "page" : undefined} className="pill">
          {t.label}
        </Link>
      ))}
    </nav>
  );

  if (tab === "team") {
    const [team, myTeams, forMe] = await Promise.all([
      seats > 0 ? loadTeam(supabase, user.id) : Promise.resolve({ members: [], invites: [] }),
      loadMyTeams(supabase),
      loadPendingInvites(supabase),
    ]);
    return (
      <div>
        <h1 className="display">Organisation</h1>
        {tabs}
        {forMe.length > 0 && (
          <div className="mt-10">
            <PendingInvites invites={forMe} />
          </div>
        )}
        <div className="mt-10">
          <TeamPanel
            canHaveTeam={seats > 0}
            seats={seats}
            members={team.members}
            invites={team.invites}
            myTeams={myTeams}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="display">Organisation profile</h1>
      <p className="t-lead mt-4 max-w-2xl">
        Set this up once. Every event you create uses it, so guests opening your links see who it&apos;s from.
      </p>
      <p className="t-meta mt-3">
        {steps.done} of {steps.total} done
      </p>
      {tabs}
      <div className="mt-10 md:mt-14">
        <Section
          n={1}
          title="Name, website and logo"
          sub="Shown on your invite pages and the “photos coming soon” page."
          done={steps.details && steps.logo}
        >
          <ProfileForm userId={user.id} profile={profile} />
        </Section>
        <Section
          id="verification"
          n={2}
          title="Get verified"
          sub="For organisations with their own website. Guests see a Verified badge with your name and website."
          done={steps.verification}
        >
          <VerificationSection
            current={verification}
            defaults={{ name: profile?.org_name, website: profile?.website }}
            paid={host.plan !== "free"}
          />
        </Section>
      </div>
    </div>
  );
}
