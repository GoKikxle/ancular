import { VerifyOrganisers, type VerifiedRow } from "@/components/admin/VerifyOrganisers";
import { createAdminClient } from "@/lib/supabase/server";

export default async function AdminVerification() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("organiser_verifications")
    .select("user_id, org_name, website_domain, contact_email, status, requested_at, decided_at, note")
    .order("requested_at", { ascending: false });
  // Verification is for paid plans only, so show each organisation's plan beside its request.
  const rows = await Promise.all(
    ((data ?? []) as VerifiedRow[]).map(async (r) => {
      const { data: plan } = await admin.rpc("host_active_plan", { p_user: r.user_id });
      return { ...r, plan: (plan as string | null) ?? "free" };
    })
  );
  return (
    <div className="space-y-10">
      <h1 className="display">Verification</h1>
      <VerifyOrganisers rows={rows} />
    </div>
  );
}
