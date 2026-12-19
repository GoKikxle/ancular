import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { ClearSearchForm, DeleteAccountForm, ProfileForm } from "./SettingsForms";
import { PlanSection } from "@/components/billing/PlanSection";
import Link from "next/link";
import { EmailNotifications } from "@/components/settings/EmailNotifications";
import { billingEnabled } from "@/lib/billing";
import { visitorCurrency } from "@/lib/currency";
import { readHostPlanState, shortDate } from "@/lib/plan-state";

export const metadata: Metadata = { title: "Settings" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-hairline py-8 md:grid-cols-[1fr_2fr] md:gap-10 md:py-10">
      <h2 className="t-title">{title}</h2>
      <div className="max-w-md">{children}</div>
    </section>
  );
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  const { supabase, user } = await getUser();
  if (!user) redirect("/login?next=/settings");

  const name = (user.user_metadata?.full_name as string | undefined)?.trim() ?? "";
  const billingOn = billingEnabled();
  const [{ data: billing }, host, currency, { data: prefs }] = await Promise.all([
    supabase.from("host_billing").select("stripe_subscription_id").eq("user_id", user.id).maybeSingle(),
    readHostPlanState(supabase),
    visitorCurrency(),
    supabase.from("notification_settings").select("emails").eq("user_id", user.id).maybeSingle(),
  ]);

  return (
    <div>
      <h1 className="display">Settings</h1>
      <div className="mt-10 md:mt-16">
        <Section title="Account">
          <ProfileForm name={name} email={user.email ?? ""} />
        </Section>
        <Section title="Plan and billing">
          <PlanSection
            host={{
              plan: host.plan,
              interval: host.interval,
              renews: host.plan !== "free" && billing?.stripe_subscription_id ? shortDate(host.periodEnd) : null,
              trialStarted: !!host.trialStarted,
              eventsCreated: host.eventsCreated,
              eventsLimit: host.eventsLimit,
              scansUsed: host.scansUsed,
              scansLimit: host.scansLimit,
              hasSubscription: !!billing?.stripe_subscription_id,
            }}
            justPaid={paid === "1"}
            billingOn={billingOn}
            currency={currency}
          />
        </Section>
        <Section title="Notifications">
          <EmailNotifications on={prefs?.emails ?? true} />
        </Section>
        <Section title="Organisation">
          <p className="t-item-sub">
            Your organisation&apos;s name, website, logo and verification are on your{" "}
            <Link href="/profile" className="font-semibold text-ink underline underline-offset-4">
              organisation profile
            </Link>
            .
          </p>
        </Section>
        <Section title="Face search">
          <ClearSearchForm />
        </Section>
        <Section title="Delete account">
          <DeleteAccountForm />
        </Section>
      </div>
    </div>
  );
}
