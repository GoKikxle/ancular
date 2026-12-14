"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { update, useWorld } from "@/lib/albie/client-store";
import { uid } from "@/lib/albie/format";
import {
  approveExtraGuest,
  briefingShort,
  clock,
  counts,
  daysUntil,
  declineExtraGuest,
  handleCouple,
  handleGuest,
  householdGuests,
  partLabel,
  shortDate,
  weddingDay,
  type Guest,
  type WeddingStore,
} from "@/lib/albie/wedding";
import { AgentPanel, AppFrame, Caption, Decision, HowItWorks, Loading, PageTitle, Phone, Thread, type ChatLine } from "./kit";

const HOST_TABS = ["home", "guests", "messages", "details"] as const;

function say(text: string) {
  update((world) => {
    const now = new Date();
    world.wedding.coupleThread.push({ id: uid(), role: "couple", body: text, createdAt: now.toISOString() });
    const reply = handleCouple(world.wedding, /^send it$/i.test(text) ? "yes" : /^not yet$/i.test(text) ? "no" : text, now);
    world.wedding.coupleThread.push({ id: uid(), role: "agent", body: reply, createdAt: now.toISOString() });
    world.wedding.log.unshift({ id: uid(), at: now.toISOString(), request: text, summary: reply });
  });
}

/** A decision made with a button is still told to Albie, so the thread is the record. */
function decide(text: string, act: (store: WeddingStore, now: Date) => string) {
  update((world) => {
    const now = new Date();
    world.wedding.coupleThread.push({ id: uid(), role: "couple", body: text, createdAt: now.toISOString() });
    world.wedding.coupleThread.push({ id: uid(), role: "agent", body: act(world.wedding, now), createdAt: now.toISOString() });
  });
}

export function WeddingApp({ tab }: { tab: string }) {
  const world = useWorld();
  if (!world) return <Loading />;
  const store = world.wedding;
  const guestView = tab === "guest";
  const current = (HOST_TABS as readonly string[]).includes(tab) ? tab : "home";
  const attention = store.conversations.filter((item) => item.status === "needs_attention").length;
  const layout = guestView ? "guest" : current === "home" ? "home" : "page";

  const agent = (
    <AgentPanel
      status={store.paused ? "Paused · guests will wait for you" : "Looking after your guests"}
      intro={layout === "home" ? briefingShort(store, new Date()) : undefined}
      lines={store.coupleThread.map((line) => ({ id: line.id, mine: line.role === "couple", body: line.body, at: line.createdAt }))}
      quickReplies={store.pending ? ["Send it", "Not yet"] : undefined}
      suggestions={
        store.event.after
          ? ["Send the thank-yous", "How are we doing?"]
          : ["Remind everyone who hasn't RSVP'd", "Let everyone know the reception starts 30 minutes later", "What dietary requirements do we have?", "How much do we still owe?", "Who hasn't replied?"]
      }
      onSend={say}
    />
  );

  return (
    <AppFrame
      base="/albie/wedding"
      title={`${store.event.couple}’s wedding`}
      view={guestView ? "guest" : "host"}
      hostLabel="Ada & Tom"
      guestLabel="A guest"
      guestPath="guest"
      current={current}
      layout={layout}
      agent={agent}
      tabs={[
        { key: "home", label: "Albie" },
        { key: "guests", label: "Guests" },
        { key: "messages", label: "Messages", badge: attention },
        { key: "details", label: "The day" },
      ]}
    >
      {guestView ? <GuestSide store={store} /> : null}
      {!guestView && current === "home" ? (
        <>
          <div className="h-[calc(100dvh-150px)] min-h-[560px]">{agent}</div>
          <HostSide store={store} />
        </>
      ) : null}
      {!guestView && current === "guests" ? <Guests store={store} /> : null}
      {!guestView && current === "messages" ? <Messages store={store} /> : null}
      {!guestView && current === "details" ? <Details store={store} /> : null}
    </AppFrame>
  );
}

// ------------------------------------------------------------------ Host: beside the chat

function HostSide({ store }: { store: WeddingStore }) {
  const c = counts(store);
  const days = daysUntil(store.event.date, new Date());
  const needs = store.conversations.filter((item) => item.status === "needs_attention");
  const recent = store.announcements.slice(0, 2);
  return (
    <aside className="space-y-4">
      <section className="al-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="al-display text-[34px] leading-none">{store.event.after ? "Married" : days > 0 ? `${days} days` : "Today"}</p>
          <p className="text-sm al-muted">{shortDate(store.event.date)}</p>
        </div>
        <p className="mt-1 text-sm al-muted">{store.event.venue}</p>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-[var(--al-surface)]" aria-hidden>
          <span style={{ width: `${(c.yes / c.total) * 100}%` }} className="bg-[var(--al-green)]" />
          <span style={{ width: `${(c.no / c.total) * 100}%` }} className="bg-[var(--al-pink)]" />
        </div>
        <p className="mt-2 text-sm">
          {c.yes} of {c.total} coming <span className="al-muted">· {c.awaiting} to reply</span>
        </p>
      </section>

      <section className="al-panel p-4">
        <h2 className="px-1 text-sm font-medium">{needs.length ? `Needs you (${needs.length})` : "Needs you"}</h2>
        {needs.length === 0 ? <p className="mt-2 px-1 text-sm al-muted">Nothing. Albie has it.</p> : null}
        <ul className="mt-3 space-y-2">
          {needs.map((item) => {
            const household = store.households.find((h) => h.id === item.householdId);
            const fromGuest = [...store.messages].reverse().filter((m) => m.conversationId === item.id && m.role === "guest");
            const lastQuestion = (item.request ? fromGuest.find((m) => /bring|plus|extra|another/i.test(m.body)) : undefined) ?? fromGuest[0];
            if (item.request) {
              return (
                <Decision
                  key={item.id}
                  who={household?.name ?? "A guest"}
                  what={`“${lastQuestion?.body ?? item.attentionReason}”`}
                  actions={[
                    { label: "Yes, add them", primary: true, onClick: () => decide(`Yes, ${household?.name} can bring their ${item.request?.name}.`, (s, now) => approveExtraGuest(s, item.id, now)) },
                    { label: "Say no", onClick: () => decide(`No — ${household?.name} can't bring anyone else.`, (s, now) => declineExtraGuest(s, item.id, now)) },
                  ]}
                />
              );
            }
            return (
              <Decision
                key={item.id}
                who={household?.name ?? "A guest"}
                what={lastQuestion ? `“${lastQuestion.body}”` : item.attentionReason}
                actions={[{ label: "Reply", href: `/albie/wedding/messages?c=${item.id}` }]}
              />
            );
          })}
        </ul>
      </section>

      {recent.length ? (
        <section className="px-1">
          <Caption>Sent for you</Caption>
          <ul className="mt-2 space-y-3">
            {recent.map((item) => (
              <li key={item.id} className="text-sm">
                <p className="line-clamp-2">{item.body}</p>
                <p className="mt-0.5 text-xs al-faint">
                  To {item.audience}. {item.reached} reached{item.notReached ? `, ${item.notReached} not sent (WhatsApp isn’t connected)` : ""}.
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </aside>
  );
}

// ------------------------------------------------------------------ Guest side

function GuestSide({ store }: { store: WeddingStore }) {
  const [householdId, setHouseholdId] = useState(store.households.find((item) => item.name.startsWith("Priya"))?.id ?? store.households[0]?.id);
  const household = store.households.find((item) => item.id === householdId);
  if (!household) return null;
  const guests = householdGuests(store, household.id);
  const lead = guests[0];
  const conversation = store.conversations.find((item) => item.householdId === household.id);
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === conversation?.id && (message.delivery === "sent" || message.role === "guest"))
    .map((message) => ({ id: message.id, mine: message.role === "guest", body: message.body, at: message.createdAt }));
  const replied = guests.every((guest) => guest.rsvp !== "awaiting");
  const told = store.coupleThread.filter((line) => line.role === "agent" && line.body.includes(household.name)).slice(-3);

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px_minmax(0,1fr)]">
      <HowItWorks
        steps={[
          ["A guest messages", "From their invitation link. No app, no account."],
          ["Albie answers", "From the details you’ve approved — times, parking, dress code — and records their RSVP."],
          ["Anything new comes to you", "Extra guests or questions Albie can’t answer wait for your yes. Albie never guesses."],
        ]}
      />
      <div>
        <div className="mb-4 flex items-center justify-center gap-2 text-sm">
          <label htmlFor="as-guest" className="al-muted">
            You’re
          </label>
          <select id="as-guest" className="rounded-full bg-white px-3 py-1.5 shadow-[var(--al-shadow-soft)]" value={householdId} onChange={(event) => setHouseholdId(event.target.value)}>
            {store.households.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <Phone name={`${store.event.couple}’s wedding`} subtitle="Albie · automated assistant">
          <Thread
            key={household.id}
            compact
            lines={lines}
            meLabel={lead?.name ?? "You"}
            otherLabel="Albie"
            placeholder="Message"
            suggestions={
              store.event.after
                ? ["Where are the photos?", "I left my scarf at the venue"]
                : replied
                  ? ["Is there parking?", "What should we wear?", "Where can we stay?", "Who else is coming?", "Can I bring my partner?"]
                  : ["Hi!", "Yes, we'll be there", "Sadly we can't make it", "What time does it start?", "Can I bring my mum?"]
            }
            onSend={(text) =>
              update((world) => {
                handleGuest(world.wedding, { householdId: household.id, text, now: new Date() });
              })
            }
          />
        </Phone>
      </div>

      <aside className="space-y-5 lg:pt-12">
        <Caption>What Ada & Tom see</Caption>
        <div className="al-card p-5">
          <p className="font-medium">{household.name}</p>
          <p className="text-sm al-muted">
            {household.places} {household.places === 1 ? "place" : "places"} · {household.parts.map(partLabel).join(", ")}
          </p>
          <ul className="mt-3 space-y-2">
            {guests.map((guest) => (
              <li key={guest.id} className="flex items-start justify-between gap-3 text-sm">
                <span>
                  {guest.name}
                  {guest.dietary || guest.access ? <span className="block al-muted">{[guest.dietary, guest.access].filter(Boolean).join(" · ")}</span> : null}
                </span>
                <RsvpChip rsvp={guest.rsvp} />
              </li>
            ))}
          </ul>
        </div>
        {conversation?.status === "needs_attention" ? (
          <div className="rounded-[20px] bg-[var(--al-tint-cream)] p-4 text-sm">
            <p className="font-medium">Waiting for Ada & Tom</p>
            <p className="mt-0.5 al-muted">{conversation.attentionReason}. Albie hasn’t promised anything.</p>
            <Link href={`/albie/wedding/messages?c=${conversation.id}`} className="al-link mt-2 inline-block">
              Answer as Ada & Tom
            </Link>
          </div>
        ) : null}
        {told.length ? (
          <div>
            <p className="text-sm font-medium">Albie told them</p>
            <ul className="mt-2 space-y-2">
              {told.map((line) => (
                <li key={line.id} className="al-bubble-agent px-3.5 py-2 text-sm">
                  {line.body}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm al-muted">Message as this guest — RSVP, ask about parking, ask to bring someone — and watch this side update.</p>
        )}
      </aside>
    </div>
  );
}

function RsvpChip({ rsvp }: { rsvp: Guest["rsvp"] }) {
  if (rsvp === "yes") return <span className="al-chip bg-[var(--al-tint-green)]">Coming</span>;
  if (rsvp === "no") return <span className="al-chip bg-[var(--al-tint-pink)]">Can’t come</span>;
  return <span className="al-chip bg-[var(--al-tint-cream)]">Not replied</span>;
}

// ------------------------------------------------------------------ Guests

const FILTERS = ["Everyone", "Coming", "Not replied", "Can’t come", "Has a note"] as const;

function Guests({ store }: { store: WeddingStore }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Everyone");
  const c = counts(store);
  const households = store.households.filter((household) => {
    const guests = householdGuests(store, household.id);
    if (filter === "Coming") return guests.some((g) => g.rsvp === "yes");
    if (filter === "Not replied") return guests.some((g) => g.rsvp === "awaiting");
    if (filter === "Can’t come") return guests.some((g) => g.rsvp === "no");
    if (filter === "Has a note") return guests.some((g) => g.dietary || g.access);
    return true;
  });

  return (
    <div className="mx-auto max-w-[860px]">
      <PageTitle title="Guests" detail={`${c.yes} coming, ${c.awaiting} still to reply, ${c.no} can’t make it. Albie fills this in as guests message.`} />
      <div className="mt-5 flex flex-wrap gap-1">
        {FILTERS.map((item) => (
          <button key={item} type="button" aria-pressed={filter === item} className="al-tab" onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>
      <ul className="al-card mt-4 divide-y al-hair overflow-hidden">
        {households.map((household) => {
          const guests = householdGuests(store, household.id);
          return (
            <li key={household.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 hover:bg-[var(--al-paper)]">
                  <span className="min-w-0">
                    <span className="block font-medium">{household.name}</span>
                    <span className="block truncate text-sm al-muted">
                      {guests.map((g) => g.name.split(" ")[0]).join(", ")}
                      {guests.some((g) => g.dietary || g.access) ? " · has a note" : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <RsvpChip rsvp={guests.some((g) => g.rsvp === "awaiting") ? "awaiting" : guests.some((g) => g.rsvp === "yes") ? "yes" : "no"} />
                    <span aria-hidden className="al-faint transition group-open:rotate-90">›</span>
                  </span>
                </summary>
                <div className="bg-[var(--al-paper)] px-5 pb-4 pt-1">
                  <p className="text-sm al-muted">
                    {household.places} {household.places === 1 ? "place" : "places"} · {household.parts.map(partLabel).join(", ")}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {guests.map((guest) => (
                      <li key={guest.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          {guest.name}
                          {guest.dietary || guest.access ? <span className="al-muted"> — {[guest.dietary, guest.access].filter(Boolean).join(" · ")}</span> : null}
                        </span>
                        <label className="sr-only" htmlFor={`rsvp-${guest.id}`}>
                          RSVP for {guest.name}
                        </label>
                        <select
                          id={`rsvp-${guest.id}`}
                          className="rounded-full bg-white px-2.5 py-1 text-xs shadow-[var(--al-shadow-soft)]"
                          value={guest.rsvp}
                          onChange={(event) =>
                            update((world) => {
                              const row = world.wedding.guests.find((item) => item.id === guest.id);
                              if (row) row.rsvp = event.target.value as Guest["rsvp"];
                            })
                          }
                        >
                          <option value="awaiting">Not replied</option>
                          <option value="yes">Coming</option>
                          <option value="no">Can’t come</option>
                        </select>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ Messages

function Messages({ store }: { store: WeddingStore }) {
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("c"),
  );
  const conversations = useMemo(
    () =>
      [...store.conversations].sort((a, b) => {
        if ((a.status === "needs_attention") !== (b.status === "needs_attention")) return a.status === "needs_attention" ? -1 : 1;
        const last = (id: string) => [...store.messages].reverse().find((m) => m.conversationId === id)?.createdAt ?? "";
        return last(b.id).localeCompare(last(a.id));
      }),
    [store.conversations, store.messages],
  );
  const selected = conversations.find((item) => item.id === selectedId) ?? conversations[0];
  const household = store.households.find((item) => item.id === selected?.householdId);
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === selected?.id)
    .map((message) => ({
      id: message.id,
      mine: message.role !== "guest",
      body: message.body,
      at: message.createdAt,
      note:
        message.role === "couple"
          ? `From you${message.delivery === "suppressed" ? " · not sent, WhatsApp isn’t connected" : ""}`
          : message.role === "agent" && message.delivery === "suppressed"
            ? "Not sent — WhatsApp isn’t connected"
            : undefined,
    }));

  function act(fn: (convo: WeddingStore["conversations"][number]) => void) {
    if (!selected) return;
    update((world) => {
      const convo = world.wedding.conversations.find((item) => item.id === selected.id);
      if (convo) fn(convo);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div>
        <PageTitle title="Messages" />
        <ul className="mt-4 space-y-1">
          {conversations.length === 0 ? <li className="al-muted">No conversations yet.</li> : null}
          {conversations.map((item) => {
            const h = store.households.find((x) => x.id === item.householdId);
            const last = [...store.messages].reverse().find((m) => m.conversationId === item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-[18px] px-4 py-3 text-left ${item.id === selected?.id ? "bg-white shadow-[var(--al-shadow-soft)]" : "hover:bg-[rgba(255,255,255,0.5)]"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{h?.name}</span>
                    {item.status === "needs_attention" ? <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--al-yellow)]" aria-label="Needs you" /> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm al-muted">{last?.body}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {selected && household ? (
        <section className="al-card flex h-[calc(100dvh-150px)] min-h-[520px] flex-col p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b al-hair pb-3">
            <div>
              <h2 className="font-medium">{household.name}</h2>
              <p className="text-sm al-muted">
                {selected.ownership === "couple" ? "You’re replying" : selected.status === "needs_attention" ? selected.attentionReason : "Albie is answering"}
                {selected.channel === "test" ? "" : " · sample WhatsApp"}
              </p>
            </div>
            <div className="flex gap-2">
              {selected.ownership === "agent" ? (
                <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => act((c) => (c.ownership = "couple"))}>
                  I’ll reply myself
                </button>
              ) : (
                <button
                  type="button"
                  className="al-btn al-btn-light al-btn-small"
                  onClick={() =>
                    act((c) => {
                      c.ownership = "agent";
                      if (c.status === "needs_attention") c.status = "open";
                    })
                  }
                >
                  Hand back to Albie
                </button>
              )}
              {selected.status === "needs_attention" ? (
                <button
                  type="button"
                  className="al-btn al-btn-dark al-btn-small"
                  onClick={() =>
                    act((c) => {
                      c.status = "resolved";
                      c.attentionReason = "";
                    })
                  }
                >
                  Done
                </button>
              ) : null}
            </div>
          </div>
          <Thread
            key={selected.id}
            lines={lines}
            meLabel="Albie"
            otherLabel={householdGuests(store, household.id)[0]?.name ?? "Guest"}
            placeholder="Reply as yourselves"
            disabled={selected.ownership !== "couple"}
            disabledNote="Albie is answering. Choose “I’ll reply myself” to step in."
            onSend={(text) =>
              update((world) => {
                const convo = world.wedding.conversations.find((item) => item.id === selected.id);
                if (!convo) return;
                world.wedding.messages.push({
                  id: uid(),
                  conversationId: convo.id,
                  role: "couple",
                  body: text,
                  createdAt: new Date().toISOString(),
                  delivery: convo.channel === "test" ? "sent" : "suppressed",
                });
              })
            }
          />
        </section>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ The day

function Field({ label, value, onSave, rows = 2 }: { label: string; value: string; onSave: (value: string) => void; rows?: number }) {
  const [draft, setDraft] = useState(value);
  const id = `f-${label.replace(/\W/g, "")}`;
  return (
    <div className="grid gap-1.5 py-4 md:grid-cols-[160px_1fr] md:gap-6">
      <label htmlFor={id} className="pt-2 text-sm font-medium">
        {label}
      </label>
      <textarea id={id} rows={rows} className="al-field" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => draft !== value && onSave(draft)} />
    </div>
  );
}

type TextKey = "dressCode" | "parking" | "accommodation" | "transport" | "children" | "gifts" | "galleryLink";

function Details({ store }: { store: WeddingStore }) {
  const event = store.event;
  const save = (key: TextKey) => (value: string) =>
    update((world) => {
      world.wedding.event[key] = value;
    });
  return (
    <div className="mx-auto max-w-[860px] space-y-6">
      <PageTitle title="The day" detail={`${weddingDay(store)} · ${event.venue}. Albie answers guests from this page only, and asks you about anything else.`} />

      <section className="al-card px-5 py-2">
        <h2 className="pt-4 font-medium">Running order</h2>
        <ul className="divide-y al-hair">
          {[...event.schedule].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                {item.label} <span className="al-muted">· {item.place}</span>
              </span>
              <span className="text-sm al-muted">{clock(item.time)}</span>
            </li>
          ))}
        </ul>
        <p className="pb-4 text-sm al-muted">To change a time and tell guests, ask Albie: “the reception starts 30 minutes later”.</p>
      </section>

      <section className="al-card divide-y al-hair px-5">
        <Field label="Dress code" value={event.dressCode} onSave={save("dressCode")} rows={2} />
        <Field label="Parking" value={event.parking} onSave={save("parking")} rows={2} />
        <Field label="Where to stay" value={event.accommodation} onSave={save("accommodation")} rows={2} />
        <Field label="Getting there" value={event.transport} onSave={save("transport")} rows={2} />
        <Field label="Children" value={event.children} onSave={save("children")} rows={2} />
        <Field label="Gifts" value={event.gifts} onSave={save("gifts")} rows={2} />
      </section>

      <section className="al-card px-5">
        <Field label="Photo gallery" value={event.galleryLink} onSave={save("galleryLink")} rows={1} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t al-hair py-4">
          <p className="text-sm al-muted">After the day, Albie sends everyone who came a thank-you with this Ancular link. Demo: jump ahead to see it.</p>
          <button
            type="button"
            className={`al-btn al-btn-small ${event.after ? "al-btn-dark" : "al-btn-light"}`}
            aria-pressed={event.after}
            onClick={() =>
              update((world) => {
                world.wedding.event.after = !world.wedding.event.after;
              })
            }
          >
            {event.after ? "Back to before the day" : "Skip to after the wedding"}
          </button>
        </div>
      </section>
    </div>
  );
}
