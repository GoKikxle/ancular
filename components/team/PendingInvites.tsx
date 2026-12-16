import Link from "next/link";
import { ROLE_LABEL, type PendingInvite } from "@/lib/team";

/** "Kennedy invited you to their team": shown on the dashboard until accepted. */
export function PendingInvites({ invites }: { invites: PendingInvite[] }) {
  if (!invites.length) return null;
  return (
    <div className="space-y-2">
      {invites.map((i) => (
        <div key={i.token} className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] bg-fill px-4 py-3">
          <p className="t-ui">
            <strong>{i.ownerName}</strong> invited you to their team as {ROLE_LABEL[i.role]}.
          </p>
          <Link href={`/team/join?token=${i.token}`} className="btn btn-primary btn-sm">
            See invite
          </Link>
        </div>
      ))}
    </div>
  );
}
