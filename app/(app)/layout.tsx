import { redirect } from "next/navigation";
import { AccountButton, SiteHeader } from "@/components/layout/SiteHeader";
import { NewDot } from "@/components/layout/NewDot";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { confirmEmailHref } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { getUser } from "@/lib/supabase/server";
import { signOut } from "./actions";
import { Tour } from "@/components/onboarding/Tour";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, emailVerified } = await getUser();
  if (!user && process.env.NODE_ENV !== "development") redirect("/login");
  // Host dashboard / settings / new event require a confirmed email (guests use /e/…).
  if (user && !emailVerified && process.env.NODE_ENV !== "development") {
    redirect(confirmEmailHref("/dashboard"));
  }
  // Dashboard accounts are only for the Ancular dashboard: no events, profile or settings.
  if (user && isAdmin(user.email)) redirect("/admin");

  const name = user
    ? (user.user_metadata?.full_name as string | undefined)?.trim() || user.email
    : "Local preview";

  return (
    <div className="min-h-dvh">
      <SiteHeader
        logoHref="/dashboard"
        nav={[
          { href: "/dashboard", label: "Events" },
          { href: "/library", label: "Library", badge: <NewDot id="library" label="New" />, tour: "nav-library" },
          { href: "/profile", label: "Organisation", tour: "nav-profile" },
          { href: "/settings", label: "Settings", tour: "nav-settings" },
        ]}
        action={
          user ? (
            <>
              <form action={signOut}>
                <SubmitButton className="nav-link" pendingLabel="Signing out…">
                  Sign out
                </SubmitButton>
              </form>
              <AccountButton name={name ?? ""} />
            </>
          ) : (
            <span className="t-meta">Local preview</span>
          )
        }
      />
      <main className="container-page pb-24 pt-10 md:pt-16">{children}</main>
      <Tour />
    </div>
  );
}
