"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  cancelInvite,
  inviteMember,
  leaveTeam,
  removeMember,
  resendInvite,
  setMemberAccess,
  setMemberRole,
  type TeamState,
} from "@/app/(app)/profile/team-actions";
import { Modal } from "@/components/library/ui";
import { RoleBadge } from "./RoleBadge";
import { ROLE_HELP, ROLE_LABEL, TEAM_ROLES, type AccessOption, type MyTeam, type TeamInvite, type TeamMember, type TeamRole } from "@/lib/team";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

function RoleSelect({ name, value, onChange, disabled }: { name?: string; value: TeamRole; onChange?: (r: TeamRole) => void; disabled?: boolean }) {
  return (
    <select
      name={name}
      className="field h-9 w-auto py-0 pr-8 text-[14px]"
      value={onChange ? value : undefined}
      defaultValue={onChange ? undefined : value}
      disabled={disabled}
      onChange={onChange ? (e) => onChange(e.target.value as TeamRole) : undefined}
      aria-label="Role"
    >
      {TEAM_ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]}
        </option>
      ))}
    </select>
  );
}

type Options = { events: AccessOption[]; collections: AccessOption[] };

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function AccessList({
  title,
  items,
  chosen,
  save,
  empty,
}: {
  title: string;
  items: AccessOption[];
  chosen: Set<string>;
  save: (s: Set<string>) => void;
  empty: string;
}) {
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    save(next);
  };
  return (
    <section>
      <div className="flex items-center justify-between">
        <h3 className="t-item">{title}</h3>
        {items.length > 1 && (
          <button
            type="button"
            className="nav-link"
            onClick={() => save(chosen.size === items.length ? new Set() : new Set(items.map((i) => i.id)))}
          >
            {chosen.size === items.length ? "Clear" : "Select all"}
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="t-item-sub mt-2">{empty}</p>
      ) : (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-[4px] border border-hairline">
          {items.map((i) => (
            <li key={i.id} className="border-b border-hairline last:border-0">
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-fill">
                <input type="checkbox" className="h-4 w-4 shrink-0" checked={chosen.has(i.id)} onChange={() => toggle(i.id)} />
                <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{i.name}</span>
                {i.sub && <span className="t-meta shrink-0">{i.sub}</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ticks for the events and collections a member can see. Nothing is shared until saved. */
function AccessModal({ m, who, options, onClose }: { m: TeamMember; who: string; options: Options; onClose: () => void }) {
  const [events, setEvents] = useState(new Set(m.events));
  const [cols, setCols] = useState(new Set(m.collections));
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={`What can ${who} see?`} sub={`They see only what you tick, as ${ROLE_LABEL[m.role]}. Albums inside a collection come with it.`} onClose={() => !pending && onClose()} wide>
      <div className="mt-5 grid gap-6">
        <AccessList title="Events" items={options.events} chosen={events} save={setEvents} empty="You haven't created any events yet." />
        <AccessList title="Library collections" items={options.collections} chosen={cols} save={setCols} empty="You haven't made any collections yet." />
      </div>
      {error && <p className="t-meta mt-3 !text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" disabled={pending} onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await setMemberAccess(m.userId, [...events], [...cols]);
              if (res?.error) setError(res.error);
              else onClose();
            })
          }
        >
          {pending ? "Saving…" : "Save access"}
        </button>
      </div>
    </Modal>
  );
}

function MemberRow({ m, options }: { m: TeamMember; options: Options }) {
  const [role, setRole] = useState<TeamRole>(m.role);
  const [asking, setAsking] = useState<{ kind: "role"; to: TeamRole } | { kind: "remove" } | { kind: "access" } | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const who = m.name || m.email;

  function confirmRole(to: TeamRole) {
    start(async () => {
      const res = await setMemberRole(m.userId, to);
      if (res?.error) setError(res.error);
      else {
        setRole(to);
        setError(null);
      }
      setAsking(null);
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="t-item truncate">{who}</p>
        <p className="t-item-sub truncate">{m.name ? m.email : `Joined ${dateFmt.format(new Date(m.joinedAt))}`}</p>
        <p className="t-meta mt-0.5">
          {m.events.length || m.collections.length
            ? `${plural(m.events.length, "event", "events")} · ${plural(m.collections.length, "collection", "collections")}`
            : "Not added to anything yet"}
        </p>
        {error && <p className="t-meta !text-danger">{error}</p>}
      </div>
      {/* Choosing a role only asks; nothing changes until it's confirmed. */}
      <button type="button" className="btn btn-quiet btn-sm" disabled={pending} onClick={() => setAsking({ kind: "access" })}>
        Access
      </button>
      <RoleSelect value={role} disabled={pending} onChange={(to) => to !== role && setAsking({ kind: "role", to })} />
      <button type="button" className="btn btn-quiet btn-sm hover:!text-danger" disabled={pending} onClick={() => setAsking({ kind: "remove" })}>
        Remove
      </button>

      {asking?.kind === "role" && (
        <Modal
          title={`Make ${who} ${ROLE_LABEL[asking.to] === "Event admin" ? "an" : "a"} ${ROLE_LABEL[asking.to]}?`}
          sub={`They're ${ROLE_LABEL[role] === "Event admin" ? "an" : "a"} ${ROLE_LABEL[role]} now. This takes effect straight away.`}
          onClose={() => !pending && setAsking(null)}
        >
          <div className="mt-5 grid gap-2">
            <div className="rounded-[4px] bg-fill p-3">
              <p className="t-meta">Now · {ROLE_LABEL[role]}</p>
              <p className="t-item-sub mt-1">{ROLE_HELP[role]}</p>
            </div>
            <div className="rounded-[4px] p-3 shadow-[inset_0_0_0_1.5px_var(--ink)]">
              <p className="t-meta">New · {ROLE_LABEL[asking.to]}</p>
              <p className="t-item-sub mt-1">{ROLE_HELP[asking.to]}</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setAsking(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => confirmRole(asking.to)}>
              {pending ? "Changing…" : `Change to ${ROLE_LABEL[asking.to]}`}
            </button>
          </div>
        </Modal>
      )}

      {asking?.kind === "access" && <AccessModal m={m} who={who} options={options} onClose={() => setAsking(null)} />}

      {asking?.kind === "remove" && (
        <Modal
          title={`Remove ${who} from your team?`}
          sub="They lose access to your events and Library straight away. Photos they uploaded stay."
          onClose={() => !pending && setAsking(null)}
        >
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setAsking(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" disabled={pending} onClick={() => start(() => removeMember(m.userId))}>
              {pending ? "Removing…" : "Remove"}
            </button>
          </div>
        </Modal>
      )}
    </li>
  );
}

function InviteRow({ inv }: { inv: TeamInvite }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<TeamState>(undefined);
  const expired = new Date(inv.expiresAt) < new Date();
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="t-item truncate">{inv.email}</p>
          <p className="t-item-sub">
            {ROLE_LABEL[inv.role]} · {expired ? "Invite expired" : `Invited ${dateFmt.format(new Date(inv.createdAt))}`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-quiet btn-sm"
          disabled={pending}
          onClick={() => start(async () => setNote(await resendInvite(inv.id)))}
        >
          {pending ? "Sending…" : "Resend"}
        </button>
        <button type="button" className="btn btn-quiet btn-sm hover:!text-danger" disabled={pending} onClick={() => start(() => cancelInvite(inv.id))}>
          Cancel
        </button>
      </div>
      {note?.sent && !note.error && <p className="t-meta mt-1">Sent again to {note.sent}.</p>}
      {note?.error && <p className="t-meta mt-1 !text-danger">{note.error}</p>}
    </li>
  );
}

function InviteForm({ seatsLeft }: { seatsLeft: number }) {
  const [state, action, pending] = useActionState<TeamState, FormData>(inviteMember, undefined);
  const [role, setRole] = useState<TeamRole>("contributor");
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          name="email"
          type="email"
          required
          placeholder="name@company.com"
          className="field h-10 min-w-0 flex-1 basis-56"
          aria-label="Email address"
          disabled={seatsLeft <= 0}
        />
        <RoleSelect value={role} onChange={setRole} disabled={seatsLeft <= 0} />
        <input type="hidden" name="role" value={role} />
        <button type="submit" className="btn btn-primary h-10" disabled={pending || seatsLeft <= 0}>
          {pending ? "Sending…" : "Send invite"}
        </button>
      </div>
      {seatsLeft <= 0 ? (
        <p className="t-item-sub">
          All seats are used. Remove someone to invite another person, or{" "}
          <Link href="/settings#plan" className="font-semibold text-ink underline underline-offset-4">
            upgrade for more
          </Link>
          .
        </p>
      ) : (
        <p className="t-item-sub">{ROLE_HELP[role]}</p>
      )}
      {state?.error && (
        <p role="alert" className="t-ui rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
          {state.error}
        </p>
      )}
      {state?.sent && !state.error && (
        <p className="t-ui rounded-[4px] bg-fill px-3 py-2.5">
          Invite sent to {state.sent}. They&apos;ll join once they sign up or sign in with that email.
        </p>
      )}
    </form>
  );
}

export function TeamPanel({
  canHaveTeam,
  seats,
  members,
  invites,
  myTeams,
  options,
}: {
  canHaveTeam: boolean;
  seats: number;
  members: TeamMember[];
  invites: TeamInvite[];
  myTeams: MyTeam[];
  options: Options;
}) {
  const used = members.length + invites.filter((i) => new Date(i.expiresAt) > new Date()).length;
  const [leaving, startLeave] = useTransition();

  return (
    <div className="max-w-2xl space-y-12">
      {myTeams.length > 0 && (
        <section>
          <h2 className="t-title">Teams you&apos;re on</h2>
          <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
            {myTeams.map((t) => (
              <li key={t.ownerId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="t-item truncate">{t.ownerName}</p>
                  <RoleBadge role={t.role} className="mt-1.5" />
                </div>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm hover:!text-danger"
                  disabled={leaving}
                  onClick={() => {
                    if (confirm(`Leave ${t.ownerName}'s team? You'll lose access to their events.`)) startLeave(() => leaveTeam(t.ownerId));
                  }}
                >
                  Leave
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="t-title">Your team</h2>
        {!canHaveTeam ? (
          <div className="mt-4 rounded-[4px] bg-fill p-5">
            <p className="t-item">Teams come with Premium and Enterprise</p>
            <p className="t-item-sub mt-1">
              Invite photographers and colleagues to upload to your events and Library, each with their own login and role.
              Premium includes 5 team members, Enterprise 10.
            </p>
            <Link href="/settings#plan" className="btn btn-primary btn-sm mt-4">
              See plans
            </Link>
          </div>
        ) : (
          <>
            <p className="t-item-sub mt-2">
              Members see only the events and collections you add them to, using Access. Everything they do counts on your plan. {used} of {seats} seats used.
            </p>
            <div className="mt-5">
              <InviteForm seatsLeft={seats - used} />
            </div>

            {(members.length > 0 || invites.length > 0) && (
              <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
                {members.map((m) => (
                  <MemberRow key={m.userId} m={m} options={options} />
                ))}
                {invites.map((i) => (
                  <InviteRow key={i.id} inv={i} />
                ))}
              </ul>
            )}

          </>
        )}
      </section>
    </div>
  );
}
