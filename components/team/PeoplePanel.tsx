"use client";

import { useState, useTransition } from "react";
import { setCollectionMember, setEventMember } from "@/app/(app)/profile/team-actions";
import { ROLE_LABEL, type AccountRole, type Person } from "@/lib/team";

/**
 * Who on the team can see this event or collection. The owner adds and removes anyone; an event admin
 * on it can remove Viewers and Contributors.
 */
export function PeoplePanel({
  kind,
  targetId,
  people: initial,
  me,
}: {
  kind: "event" | "collection";
  targetId: string;
  people: Person[];
  me: AccountRole;
}) {
  const [people, setPeople] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const on = people.filter((p) => p.onIt);
  const off = people.filter((p) => !p.onIt);
  const noun = kind === "event" ? "event" : "collection";

  function change(p: Person, next: boolean) {
    setBusy(p.userId);
    setError(null);
    start(async () => {
      const res = kind === "event" ? await setEventMember(targetId, p.userId, next) : await setCollectionMember(targetId, p.userId, next);
      if (res?.error) setError(res.error);
      else setPeople((list) => list.map((x) => (x.userId === p.userId ? { ...x, onIt: next } : x)));
      setBusy(null);
    });
  }

  const canRemove = (p: Person) => !p.createdIt && (me === "owner" || (me === "event_admin" && p.role !== "event_admin"));

  const Row = ({ p }: { p: Person }) => (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="t-item truncate">{p.name || p.email}</p>
        <p className="t-meta truncate">
          {ROLE_LABEL[p.role]}
          {p.name ? ` · ${p.email}` : ""}
          {p.createdIt ? ` · Created this ${noun}` : ""}
        </p>
      </div>
      {p.onIt
        ? canRemove(p) && (
            <button type="button" className="btn btn-quiet btn-sm hover:!text-danger" disabled={busy === p.userId} onClick={() => change(p, false)}>
              {busy === p.userId ? "Removing…" : "Remove"}
            </button>
          )
        : me === "owner" && (
            <button type="button" className="btn btn-quiet btn-sm" disabled={busy === p.userId} onClick={() => change(p, true)}>
              {busy === p.userId ? "Adding…" : "Add"}
            </button>
          )}
    </li>
  );

  if (!people.length) {
    return (
      <p className="t-item-sub">
        {me === "owner"
          ? "Your team is empty. Invite people from Organisation › Team, then add them here."
          : "Nobody from the team is on this yet."}
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <section>
        <h3 className="t-item">
          On this {noun} <span className="text-ink-4">{on.length}</span>
        </h3>
        {on.length === 0 ? (
          <p className="t-item-sub mt-2">Only you can see it{me === "owner" ? ". Add people from your team below." : "."}</p>
        ) : (
          <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
            {on.map((p) => (
              <Row key={p.userId} p={p} />
            ))}
          </ul>
        )}
      </section>
      {me === "owner" && off.length > 0 && (
        <section>
          <h3 className="t-item">Rest of your team</h3>
          <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
            {off.map((p) => (
              <Row key={p.userId} p={p} />
            ))}
          </ul>
        </section>
      )}
      {error && <p className="t-meta !text-danger">{error}</p>}
    </div>
  );
}
