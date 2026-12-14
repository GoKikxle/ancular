"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { update, useWorld } from "@/lib/albie/client-store";
import { formatTime, uid } from "@/lib/albie/format";
import {
  briefingText,
  clock,
  counts,
  daysUntil,
  handleCouple,
  handleGuest,
  householdGuests,
  partLabel,
  shortDate,
  weddingDay,
  type Guest,
  type WeddingStore,
} from "@/lib/albie/wedding";
import { AgentPanel, AppFrame, greeting, Loading, SectionTitle, Stat, Thread, type ChatLine } from "./kit";

const TABS = ["home", "guests", "messages", "details", "guest"] as const;
type WeddingTab = (typeof TABS)[number];

export function WeddingApp({ tab }: { tab: string }) {
  const world = useWorld();
  if (!world) return <Loading />;
  const store = world.wedding;
  const current: WeddingTab = (TABS as readonly string[]).includes(tab) ? (tab as WeddingTab) : "home";
  const attention = store.conversations.filter((item) => item.status === "needs_attention").length;

  const agent = (
    <AgentPanel
      status={store.paused ? "Paused · guests will wait for you" : "Looking after your guests"}
      lines={store.coupleThread.map((line) => ({ id: line.id, mine: line.role === "couple", body: line.body, at: line.createdAt }))}
      quickReplies={store.pending ? ["Send it", "Not yet"] : undefined}
      suggestions={
        store.event.after
          ? ["Send the thank-yous", "How are we doing?", "Who came?"]
          : ["How are we doing?", "Remind everyone who hasn't RSVP'd", "Yes, Sarah's daughter can come", "Let everyone know the reception starts 30 minutes later", "How much do we still owe?", "What dietary requirements do we have?"]
      }
      onSend={(text) =>
        update((world) => {
          const now = new Date();
          world.wedding.coupleThread.push({ id: uid(), role: "couple", body: text, createdAt: now.toISOString() });
          const reply = handleCouple(world.wedding, /^send it$/i.test(text) ? "yes" : /^not yet$/i.test(text) ? "no" : text, now);
          world.wedding.coupleThread.push({ id: uid(), role: "agent", body: reply, createdAt: now.toISOString() });
          world.wedding.log.unshift({ id: uid(), at: now.toISOString(), request: text, summary: reply });
        })
      }
    />
  );

  return (
    <AppFrame
      base="/albie/wedding"
      context={`${store.event.couple} · ${shortDate(store.event.date)}`}
      current={current}
      home={current === "home"}
      tabs={[
        { key: "home", label: "Home" },
        { key: "guests", label: "Guests" },
        { key: "messages", label: "Messages", badge: attention },
        { key: "details", label: "The day" },
        { key: "guest", label: "Try as a guest" },
      ]}
      agent={agent}
    >
      {current === "home" ? <Home store={store} /> : null}
      {current === "guests" ? <Guests store={store} /> : null}
      {current === "messages" ? <Messages store={store} /> : null}
      {current === "details" ? <Details store={store} /> : null}
      {current === "guest" ? <TryAsGuest store={store} /> : null}
    </AppFrame>
  );
}

// ------------------------------------------------------------------ Home

function Home({ store }: { store: WeddingStore }) {
  const c = counts(store);
  const now = new Date();
  const days = daysUntil(store.event.date, now);
  const needs = store.conversations.filter((item) => item.status === "needs_attention");
  const confirmedShare = c.total ? (c.yes / c.total) * 100 : 0;
  const declinedShare = c.total ? (c.no / c.total) * 100 : 0;
  return (
    <div className="space-y-5">
      <section className="al-rise">
        <h1 className="al-display text-[40px] md:text-[56px]">
          {greeting(now)}, {store.event.hosts.join(" & ")}.
        </h1>
        <p className="mt-3 max-w-[640px] text-[17px] leading-relaxed al-muted">{briefingText(store, now)}</p>
      </section>

      <section className="al-card overflow-hidden">
        <div className="grid gap-0 md:grid-cols-[1.1fr_1fr]">
          <div className="p-6">
            <p className="text-sm al-muted">{store.event.after ? "The day" : "The big day"}</p>
            <p className="al-display mt-2 text-[30px]">{weddingDay(store)}</p>
            <p className="mt-1 al-muted">{store.event.venue}</p>
            <div className="mt-6">
              <div className="flex h-3 overflow-hidden rounded-full bg-[var(--al-surface)]" aria-hidden>
                <span style={{ width: `${confirmedShare}%` }} className="bg-[var(--al-green)]" />
                <span style={{ width: `${declinedShare}%` }} className="bg-[var(--al-pink)]" />
              </div>
              <p className="mt-2 text-sm al-muted">
                {c.yes} of {c.total} guests confirmed · RSVPs due {shortDate(store.event.rsvpBy)}
              </p>
            </div>
          </div>
          <div className="relative flex min-h-[180px] items-end justify-center gap-3 bg-[var(--al-tint-cream)] px-6 pt-8" aria-hidden>
            <span className="al-arch h-[70%] w-16 bg-[var(--al-blue)]" />
            <span className="al-arch h-[95%] w-20 bg-[var(--al-yellow)]" />
            <span className="al-arch h-[60%] w-14 bg-[var(--al-green)]" />
            <span className="al-arch h-[80%] w-12 bg-[var(--al-pink)]" />
            <div className="absolute left-6 top-6 z-10 rounded-[18px] bg-[rgba(255,255,255,0.85)] px-4 py-3 backdrop-blur-sm">
              <p className="al-display text-[40px] leading-none">{store.event.after ? "Done" : days > 0 ? days : "Today"}</p>
              {!store.event.after && days > 0 ? <p className="mt-1 text-sm al-muted">days to go</p> : null}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Coming" value={c.yes} detail="guests confirmed" tint="var(--al-tint-green)" />
        <Stat label="Waiting" value={c.awaiting} detail={`${c.awaitingHouseholds.length} households`} tint="var(--al-tint-cream)" />
        <Stat label="Can’t come" value={c.no} detail="sent their regrets" tint="var(--al-tint-pink)" />
        <Stat label="Notes" value={c.dietary} detail="dietary or access" tint="var(--al-tint-blue)" />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="al-panel p-5">
          <h2 className="text-lg font-medium">Needs you</h2>
          {needs.length === 0 ? <p className="mt-3 al-muted">Nothing. Albie has it.</p> : null}
          <ul className="mt-3 space-y-3">
            {needs.map((item) => {
              const household = store.households.find((h) => h.id === item.householdId);
              return (
                <li key={item.id}>
                  <Link href={`/albie/wedding/messages?c=${item.id}`} className="al-link">
                    {household?.name}
                  </Link>
                  <p className="text-sm al-muted">{item.attentionReason}</p>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="al-panel p-5">
          <h2 className="text-lg font-medium">Running order</h2>
          <ul className="mt-3 space-y-2">
            {[...store.event.schedule].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
              <li key={item.id} className="flex justify-between gap-4 text-[15px]">
                <span>{item.label}</span>
                <span className="al-muted">{clock(item.time)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {store.announcements.length ? (
        <section className="al-panel p-5">
          <h2 className="text-lg font-medium">Sent for you</h2>
          <ul className="mt-3 space-y-3">
            {store.announcements.slice(0, 4).map((item) => (
              <li key={item.id}>
                <p className="text-sm al-muted">
                  To {item.audience} · {formatTime(item.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{item.body}</p>
                <p className="mt-1 text-xs al-faint">
                  Reached {item.reached} on the test line. {item.notReached ? `${item.notReached} not sent — WhatsApp isn’t connected.` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ Guests

const FILTERS = ["Everyone", "Coming", "Waiting", "Can’t come", "Notes"] as const;

function rsvpChip(rsvp: Guest["rsvp"]) {
  if (rsvp === "yes") return <span className="al-chip bg-[var(--al-tint-green)]">Coming</span>;
  if (rsvp === "no") return <span className="al-chip bg-[var(--al-tint-pink)]">Can’t come</span>;
  return <span className="al-chip bg-[var(--al-tint-cream)]">Waiting</span>;
}

function Guests({ store }: { store: WeddingStore }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Everyone");
  const [query, setQuery] = useState("");
  const c = counts(store);
  const households = store.households.filter((household) => {
    const guests = householdGuests(store, household.id);
    const hay = `${household.name} ${guests.map((g) => g.name).join(" ")}`.toLowerCase();
    if (query && !hay.includes(query.toLowerCase())) return false;
    if (filter === "Coming") return guests.some((g) => g.rsvp === "yes");
    if (filter === "Waiting") return guests.some((g) => g.rsvp === "awaiting");
    if (filter === "Can’t come") return guests.some((g) => g.rsvp === "no");
    if (filter === "Notes") return guests.some((g) => g.dietary || g.access);
    return true;
  });

  function setRsvp(guestId: string, rsvp: Guest["rsvp"]) {
    update((world) => {
      const guest = world.wedding.guests.find((item) => item.id === guestId);
      if (guest) guest.rsvp = rsvp;
    });
  }

  return (
    <div>
      <SectionTitle
        title="Guests"
        detail={`${c.total} guests in ${store.households.length} households. Albie only tells each guest about their own invitation.`}
      />
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <button key={item} type="button" aria-pressed={filter === item} className="al-tab" onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
        <label className="sr-only" htmlFor="guest-search">
          Search guests
        </label>
        <input id="guest-search" className="al-field ml-auto max-w-[240px] py-2" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <ul className="mt-5 space-y-3">
        {households.map((household) => (
          <li key={household.id} className="al-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[17px] font-medium">{household.name}</h2>
              <p className="text-sm al-muted">
                {household.places} {household.places === 1 ? "place" : "places"} · {household.parts.map(partLabel).join(", ").replace(/the /g, "")}
                {household.tags.length ? ` · ${household.tags.join(", ")}` : ""}
              </p>
            </div>
            <ul className="mt-3 divide-y al-hair">
              {householdGuests(store, household.id).map((guest) => (
                <li key={guest.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <p>{guest.name}</p>
                    {guest.dietary || guest.access ? <p className="text-sm al-muted">{[guest.dietary, guest.access].filter(Boolean).join(" · ")}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {rsvpChip(guest.rsvp)}
                    <label className="sr-only" htmlFor={`rsvp-${guest.id}`}>
                      RSVP for {guest.name}
                    </label>
                    <select
                      id={`rsvp-${guest.id}`}
                      className="rounded-full bg-[var(--al-surface)] px-2 py-1 text-xs"
                      value={guest.rsvp}
                      onChange={(event) => setRsvp(guest.id, event.target.value as Guest["rsvp"])}
                    >
                      <option value="awaiting">Waiting</option>
                      <option value="yes">Coming</option>
                      <option value="no">Can’t come</option>
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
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
        const last = (id: string) => [...store.messages].reverse().find((m) => m.conversationId === id)?.createdAt ?? "";
        if ((a.status === "needs_attention") !== (b.status === "needs_attention")) return a.status === "needs_attention" ? -1 : 1;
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
    <div>
      <SectionTitle title="Messages" detail="Every guest conversation. Take one over whenever you like — Albie steps back until you hand it back." />
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ul className="space-y-1">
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
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{h?.name}</span>
                    {item.status === "needs_attention" ? <span className="al-chip bg-[var(--al-tint-cream)]">Needs you</span> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm al-muted">{last?.body}</span>
                  <span className="mt-0.5 block text-[11px] al-faint">{item.channel === "test" ? "Test line" : "Sample WhatsApp"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {selected && household ? (
          <section className="al-card flex h-[min(72dvh,680px)] flex-col p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">{household.name}</h2>
                <p className="text-sm al-muted">
                  {selected.channel === "test" ? "Test line" : "Sample WhatsApp history"} ·{" "}
                  {selected.ownership === "couple" ? "With you" : selected.status === "needs_attention" ? "Needs you" : "With Albie"}
                </p>
                {selected.attentionReason ? <p className="mt-1 text-sm">{selected.attentionReason}</p> : null}
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {selected.ownership === "agent" ? (
                  <button type="button" className="al-link" onClick={() => act((c) => (c.ownership = "couple"))}>
                    I’ll take this
                  </button>
                ) : (
                  <button
                    type="button"
                    className="al-link"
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
                <button
                  type="button"
                  className="al-link"
                  onClick={() =>
                    act((c) => {
                      c.status = "resolved";
                      c.attentionReason = "";
                    })
                  }
                >
                  Mark done
                </button>
              </div>
            </div>
            <Thread
              lines={lines}
              meLabel="Albie"
              otherLabel={householdGuests(store, household.id)[0]?.name ?? "Guest"}
              placeholder="Reply as yourselves"
              disabled={selected.ownership !== "couple"}
              disabledNote="Albie is answering. Take the conversation to reply yourselves."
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
    </div>
  );
}

// ------------------------------------------------------------------ The day

function Field({ label, value, onSave, rows = 2 }: { label: string; value: string; onSave: (value: string) => void; rows?: number }) {
  const [draft, setDraft] = useState(value);
  const id = `f-${label.replace(/\W/g, "")}`;
  return (
    <div>
      <label htmlFor={id} className="text-sm al-muted">
        {label}
      </label>
      <textarea id={id} rows={rows} className="al-field mt-1.5" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => draft !== value && onSave(draft)} />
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
  const owing = store.suppliers.reduce((sum, item) => sum + item.totalPence - item.paidPence, 0);
  return (
    <div className="space-y-5">
      <SectionTitle title="The day" detail="What Albie tells guests. Albie only answers from what’s here, and asks you about anything else." />
      <section className="al-card p-6">
        <h2 className="text-lg font-medium">Running order</h2>
        <ul className="mt-3 divide-y al-hair">
          {[...event.schedule].sort((a, b) => a.time.localeCompare(b.time)).map((item) => (
            <li key={item.id} className="grid grid-cols-[80px_1fr_auto] items-center gap-3 py-2.5">
              <input
                aria-label={`Time for ${item.label}`}
                type="time"
                className="rounded-full bg-[var(--al-surface)] px-2 py-1 text-sm"
                value={item.time}
                onChange={(e) =>
                  update((world) => {
                    const row = world.wedding.event.schedule.find((x) => x.id === item.id);
                    if (row && e.target.value) row.time = e.target.value;
                  })
                }
              />
              <span>
                {item.label} <span className="al-muted">· {item.place}</span>
              </span>
              <span className="al-chip bg-[var(--al-surface)]">{partLabel(item.part).replace("the ", "")}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm al-muted">Changing a time here doesn’t message anyone. To tell guests, ask Albie — “let everyone know the reception starts 30 minutes later”.</p>
      </section>
      <section className="al-card grid gap-4 p-6 md:grid-cols-2">
        <Field label="Dress code" value={event.dressCode} onSave={save("dressCode")} rows={3} />
        <Field label="Parking" value={event.parking} onSave={save("parking")} rows={3} />
        <Field label="Where to stay" value={event.accommodation} onSave={save("accommodation")} rows={3} />
        <Field label="Getting there" value={event.transport} onSave={save("transport")} rows={3} />
        <Field label="Children" value={event.children} onSave={save("children")} rows={2} />
        <Field label="Gifts" value={event.gifts} onSave={save("gifts")} rows={2} />
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="al-card p-6">
          <h2 className="text-lg font-medium">Photos, after the day</h2>
          <p className="mt-2 text-sm al-muted">
            When it’s over, Albie sends each guest who came a thank-you with your Ancular gallery link. They take one selfie and see the photos they’re in.
          </p>
          <div className="mt-3">
            <Field label="Ancular gallery link" value={event.galleryLink} onSave={save("galleryLink")} rows={1} />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[18px] bg-[var(--al-tint-cream)] p-4">
            <div>
              <p className="font-medium">Skip to after the wedding</p>
              <p className="text-sm al-muted">Demo only. See how thank-yous and photos work.</p>
            </div>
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
              {event.after ? "On" : "Off"}
            </button>
          </div>
        </div>
        <div className="al-card p-6">
          <h2 className="text-lg font-medium">Suppliers</h2>
          <p className="mt-2 text-sm al-muted">From the payments you’ve told Albie about. Albie can’t see your bank.</p>
          <ul className="mt-3 divide-y al-hair">
            {store.suppliers.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  {item.name} <span className="text-sm al-muted">· {item.role}</span>
                </span>
                <span className="text-sm">
                  {item.paidPence >= item.totalPence ? (
                    <span className="al-chip bg-[var(--al-tint-green)]">Paid</span>
                  ) : (
                    `£${((item.totalPence - item.paidPence) / 100).toLocaleString("en-GB")} left`
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">£{(owing / 100).toLocaleString("en-GB")} still to pay.</p>
        </div>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Try as a guest

function TryAsGuest({ store }: { store: WeddingStore }) {
  const [householdId, setHouseholdId] = useState(store.households.find((item) => item.name.startsWith("Priya"))?.id ?? store.households[0]?.id);
  const household = store.households.find((item) => item.id === householdId);
  const conversation = store.conversations.find((item) => item.householdId === householdId);
  const lead = household ? householdGuests(store, household.id)[0] : undefined;
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === conversation?.id && (message.delivery === "sent" || message.role === "guest"))
    .map((message) => ({ id: message.id, mine: message.role === "guest", body: message.body, at: message.createdAt }));
  return (
    <div>
      <SectionTitle
        title="Try as a guest"
        detail="This stands in for WhatsApp. Pick a household — like opening their invitation link — and message Albie as them. Nothing reaches a real person."
      />
      <div className="mt-5 flex flex-wrap gap-2">
        {store.households.map((item) => (
          <button key={item.id} type="button" className="al-tab" aria-pressed={item.id === householdId} onClick={() => setHouseholdId(item.id)}>
            {item.name}
          </button>
        ))}
      </div>
      {household ? (
        <section className="al-card mx-auto mt-5 flex h-[min(70dvh,620px)] max-w-[560px] flex-col p-5">
          <p className="text-sm al-muted">
            {lead?.name} · invited to {household.parts.map(partLabel).join(", ")} · {household.places} {household.places === 1 ? "place" : "places"}
          </p>
          <Thread
            key={household.id}
            lines={lines}
            meLabel={lead?.name ?? "You"}
            otherLabel="Albie"
            placeholder="Message Albie"
            suggestions={["Hi!", "Yes, we'll be there", "Is there parking?", "What should we wear?", "Can I bring my partner?", "Who else is coming?", "Where are the photos?"]}
            onSend={(text) =>
              update((world) => {
                handleGuest(world.wedding, { householdId: household.id, text, now: new Date() });
              })
            }
          />
        </section>
      ) : null}
    </div>
  );
}
