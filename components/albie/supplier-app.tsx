"use client";

import { useMemo, useState } from "react";
import { update, useWorld } from "@/lib/albie/client-store";
import { formatMoney, formatWhen, uid } from "@/lib/albie/format";
import type { Enquiry, Store } from "@/lib/albie/types";
import { dateStatus, eventDateFrom, handleClient, handleSupplier, longDay, vendorBriefing } from "@/lib/albie/vendor";
import { AgentPanel, AppFrame, greeting, Loading, SectionTitle, Stat, Thread, type ChatLine } from "./kit";

const TABS = ["home", "enquiries", "dates", "packages", "client"] as const;
type SupplierTab = (typeof TABS)[number];

const STAGES: { key: Enquiry["stage"]; label: string; tint: string }[] = [
  { key: "new", label: "New", tint: "var(--al-tint-blue)" },
  { key: "quoted", label: "Prices sent", tint: "var(--al-tint-cream)" },
  { key: "call_booked", label: "Call booked", tint: "var(--al-tint-pink)" },
  { key: "held", label: "On hold", tint: "var(--al-surface)" },
  { key: "booked", label: "Booked", tint: "var(--al-tint-green)" },
];

/** Run a command through Albie, as if the owner had typed it, so it's logged in the thread. */
function tellAlbie(text: string) {
  update((world) => {
    const now = new Date();
    const store = world.supplier;
    store.messages.push({ id: uid(), conversationId: "owner", role: "owner", body: text, createdAt: now.toISOString(), delivery: "sent" });
    const reply = handleSupplier(store, text, now);
    store.messages.push({ id: uid(), conversationId: "owner", role: "agent", body: reply, createdAt: now.toISOString(), delivery: "sent" });
    store.actions.unshift({ id: uid(), at: now.toISOString(), request: text, summary: reply, ok: true });
  });
}

export function SupplierApp({ tab }: { tab: string }) {
  const world = useWorld();
  if (!world) return <Loading />;
  const store = world.supplier;
  const current: SupplierTab = (TABS as readonly string[]).includes(tab) ? (tab as SupplierTab) : "home";
  const attention = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention").length;
  const pending = store.pending;

  const agent = (
    <AgentPanel
      status={store.policy.paused ? "Paused · enquiries will wait for you" : "Answering enquiries"}
      lines={store.messages
        .filter((message) => message.conversationId === "owner")
        .map((message) => ({ id: message.id, mine: message.role === "owner", body: message.body, at: message.createdAt }))}
      quickReplies={pending?.kind === "block" ? ["Offer them other times", "Cancel them", "No"] : undefined}
      suggestions={["Any new enquiries?", "Hold 22 May 2027 for Owen", "What's booked?", "Am I free on 4 September 2027?", "What does tomorrow look like?", "Change the Signature Collection to £2,950"]}
      onSend={tellAlbie}
    />
  );

  return (
    <AppFrame
      base="/albie/supplier"
      context={`${store.business.name} · wedding photography`}
      current={current}
      home={current === "home"}
      tabs={[
        { key: "home", label: "Home" },
        { key: "enquiries", label: "Enquiries", badge: attention },
        { key: "dates", label: "Dates & calls" },
        { key: "packages", label: "Packages" },
        { key: "client", label: "Try as a couple" },
      ]}
      agent={agent}
    >
      {current === "home" ? <Home store={store} /> : null}
      {current === "enquiries" ? <Enquiries store={store} /> : null}
      {current === "dates" ? <Dates store={store} /> : null}
      {current === "packages" ? <Packages store={store} /> : null}
      {current === "client" ? <TryAsCouple store={store} /> : null}
    </AppFrame>
  );
}

function nameOf(store: Store, customerId: string) {
  return store.customers.find((person) => person.id === customerId)?.name ?? "Someone";
}

// ------------------------------------------------------------------ Home

function Home({ store }: { store: Store }) {
  const vendor = store.vendor!;
  const now = new Date();
  const owner = store.staff.find((member) => member.role === "owner");
  const open = vendor.enquiries.filter((item) => !["booked", "lost"].includes(item.stage));
  const today = now.toISOString().slice(0, 10);
  const booked = vendor.dates.filter((item) => item.status === "booked" && item.date >= today);
  const holds = vendor.dates.filter((item) => item.status === "held");
  const calls = store.appointments.filter((item) => item.status === "confirmed" && new Date(item.start) > now).sort((a, b) => a.start.localeCompare(b.start));
  const needs = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention");
  return (
    <div className="space-y-5">
      <section className="al-rise">
        <h1 className="al-display text-[40px] md:text-[56px]">
          {greeting(now)}, {owner?.name.split(" ")[0]}.
        </h1>
        <p className="mt-3 max-w-[640px] text-[17px] leading-relaxed al-muted">{vendorBriefing(store, now)}</p>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open enquiries" value={open.length} tint="var(--al-tint-blue)" />
        <Stat label="Calls coming up" value={calls.length} tint="var(--al-tint-pink)" />
        <Stat label="Dates on hold" value={holds.length} tint="var(--al-tint-cream)" />
        <Stat label="Weddings booked" value={booked.length} tint="var(--al-tint-green)" />
      </section>
      <section className="al-card p-5">
        <h2 className="text-lg font-medium">Couples, by stage</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-5">
          {STAGES.map((stage) => {
            const rows = vendor.enquiries.filter((item) => item.stage === stage.key);
            return (
              <div key={stage.key} className="rounded-[20px] p-3" style={{ background: stage.tint }}>
                <p className="text-sm font-medium">
                  {stage.label} <span className="al-muted">{rows.length}</span>
                </p>
                <ul className="mt-2 space-y-2">
                  {rows.map((item) => (
                    <li key={item.id} className="rounded-[14px] bg-white p-2.5 text-sm shadow-[var(--al-shadow-soft)]">
                      <p className="font-medium leading-snug">{nameOf(store, item.customerId)}</p>
                      <p className="al-muted">{item.date ? longDay(item.date).replace(/^\w+ /, "") : "No date yet"}</p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="al-panel p-5">
          <h2 className="text-lg font-medium">Needs you</h2>
          {needs.length === 0 ? <p className="mt-3 al-muted">Nothing. Albie has it.</p> : null}
          <ul className="mt-3 space-y-3">
            {needs.map((item) => (
              <li key={item.id}>
                <a href={`/albie/supplier/enquiries?c=${item.id}`} className="al-link">
                  {nameOf(store, item.customerId)}
                </a>
                <p className="text-sm al-muted">{item.attentionReason}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="al-panel p-5">
          <h2 className="text-lg font-medium">Calls</h2>
          {calls.length === 0 ? <p className="mt-3 al-muted">No calls booked.</p> : null}
          <ul className="mt-3 space-y-2">
            {calls.slice(0, 5).map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span>{nameOf(store, item.customerId)}</span>
                <span className="text-sm al-muted">{formatWhen(item.start)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Enquiries

function Enquiries({ store }: { store: Store }) {
  const vendor = store.vendor!;
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("c"),
  );
  const conversations = useMemo(
    () =>
      store.conversations
        .filter((item) => item.channel !== "owner")
        .sort((a, b) => {
          if ((a.status === "needs_attention") !== (b.status === "needs_attention")) return a.status === "needs_attention" ? -1 : 1;
          const last = (id: string) => [...store.messages].reverse().find((m) => m.conversationId === id)?.createdAt ?? "";
          return last(b.id).localeCompare(last(a.id));
        }),
    [store.conversations, store.messages],
  );
  const selected = conversations.find((item) => item.id === selectedId) ?? conversations[0];
  const enquiry = vendor.enquiries.find((item) => item.customerId === selected?.customerId && item.stage !== "lost") ?? vendor.enquiries.find((item) => item.customerId === selected?.customerId);
  const pkg = vendor.packages.find((item) => item.id === enquiry?.packageId);
  const name = selected ? nameOf(store, selected.customerId) : "";
  const first = name.split(/[ &]/)[0];
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === selected?.id)
    .map((message) => ({
      id: message.id,
      mine: message.role !== "customer",
      body: message.body,
      at: message.createdAt,
      note:
        message.role === "owner"
          ? `From you${message.delivery === "suppressed" ? " · not sent, WhatsApp isn’t connected" : ""}`
          : message.role === "agent" && message.delivery === "suppressed"
            ? "Not sent — WhatsApp isn’t connected"
            : undefined,
    }));
  const held = enquiry?.date ? dateStatus(store, enquiry.date) : undefined;

  function act(fn: (convo: Store["conversations"][number]) => void) {
    if (!selected) return;
    update((world) => {
      const convo = world.supplier.conversations.find((item) => item.id === selected.id);
      if (convo) fn(convo);
    });
  }

  return (
    <div>
      <SectionTitle title="Enquiries" detail="Every couple who’s been in touch. Albie answers from your packages and diary, and passes anything bespoke to you." />
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ul className="space-y-1">
          {conversations.map((item) => {
            const last = [...store.messages].reverse().find((m) => m.conversationId === item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-[18px] px-4 py-3 text-left ${item.id === selected?.id ? "bg-white shadow-[var(--al-shadow-soft)]" : "hover:bg-[rgba(255,255,255,0.5)]"}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{nameOf(store, item.customerId)}</span>
                    {item.status === "needs_attention" ? <span className="al-chip bg-[var(--al-tint-cream)]">Needs you</span> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm al-muted">{last?.body}</span>
                  <span className="mt-0.5 block text-[11px] al-faint">{item.channel === "test" ? "Test line" : "Sample WhatsApp"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {selected ? (
          <div className="space-y-4">
            {enquiry ? (
              <section className="al-panel flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <p className="text-sm al-muted">{STAGES.find((s) => s.key === enquiry.stage)?.label ?? "Date taken"}</p>
                  <p className="text-lg font-medium">{enquiry.date ? longDay(enquiry.date) : "No date yet"}</p>
                  <p className="text-sm al-muted">
                    {[enquiry.location, enquiry.guests ? `${enquiry.guests} guests` : "", pkg ? `${pkg.name}, ${formatMoney(pkg.pricePence)}` : ""].filter(Boolean).join(" · ") || "Details to come"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {enquiry.date && enquiry.stage !== "booked" && !held ? (
                    <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => tellAlbie(`Hold ${longDay(enquiry.date!)} for ${first}`)}>
                      Hold the date
                    </button>
                  ) : null}
                  {enquiry.date && enquiry.stage !== "booked" && (!held || held.customerId === enquiry.customerId) ? (
                    <button type="button" className="al-btn al-btn-dark al-btn-small" onClick={() => tellAlbie(`${first} has booked`)}>
                      Mark booked
                    </button>
                  ) : null}
                </div>
              </section>
            ) : null}
            <section className="al-card flex h-[min(64dvh,600px)] flex-col p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-medium">{name}</h2>
                  <p className="text-sm al-muted">
                    {selected.channel === "test" ? "Test line" : "Sample WhatsApp history"} · {selected.ownership === "team" ? "With you" : selected.status === "needs_attention" ? "Needs you" : "With Albie"}
                  </p>
                  {selected.attentionReason ? <p className="mt-1 text-sm">{selected.attentionReason}</p> : null}
                </div>
                <div className="flex gap-3 text-sm">
                  {selected.ownership === "agent" ? (
                    <button type="button" className="al-link" onClick={() => act((c) => (c.ownership = "team"))}>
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
                otherLabel={name}
                placeholder="Reply as yourself"
                disabled={selected.ownership !== "team"}
                disabledNote="Albie is answering. Take the conversation to reply yourself."
                onSend={(text) =>
                  update((world) => {
                    const convo = world.supplier.conversations.find((item) => item.id === selected.id);
                    if (!convo) return;
                    world.supplier.messages.push({
                      id: uid(),
                      conversationId: convo.id,
                      role: "owner",
                      body: text,
                      createdAt: new Date().toISOString(),
                      delivery: convo.channel === "test" ? "sent" : "suppressed",
                    });
                  })
                }
              />
            </section>
          </div>
        ) : (
          <p className="al-muted">No enquiries yet.</p>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Dates & calls

function Dates({ store }: { store: Store }) {
  const vendor = store.vendor!;
  const [check, setCheck] = useState("");
  const now = new Date();
  const asked = check ? eventDateFrom(check, now) : undefined;
  const status = asked ? dateStatus(store, asked) : undefined;
  const rows = [...vendor.dates].sort((a, b) => a.date.localeCompare(b.date));
  const byMonth = new Map<string, typeof rows>();
  for (const row of rows) {
    const [y, m] = row.date.split("-").map(Number);
    const key = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
    byMonth.set(key, [...(byMonth.get(key) ?? []), row]);
  }
  const calls = store.appointments.filter((item) => item.status === "confirmed" && new Date(item.end) > now).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <div className="space-y-5">
      <SectionTitle title="Dates & calls" detail="One wedding a day. A date is only held or booked when you say so — Albie never reserves one by itself." />
      <section className="al-card p-5">
        <label htmlFor="check-date" className="text-sm al-muted">
          Check a date
        </label>
        <input id="check-date" className="al-field mt-1.5 max-w-[320px]" placeholder="e.g. 4 September 2027" value={check} onChange={(event) => setCheck(event.target.value)} />
        {asked ? (
          <p className="mt-3">
            {longDay(asked)} is{" "}
            {status ? (
              <strong className="font-medium">
                {status.status === "booked" ? "booked" : "on hold"} for {nameOf(store, status.customerId)}
              </strong>
            ) : (
              <strong className="font-medium">free</strong>
            )}
            .
          </p>
        ) : null}
      </section>
      <section className="al-card p-5">
        <h2 className="text-lg font-medium">Weddings</h2>
        {rows.length === 0 ? <p className="mt-3 al-muted">Nothing in the diary yet.</p> : null}
        <div className="mt-3 space-y-4">
          {[...byMonth.entries()].map(([month, items]) => (
            <div key={month}>
              <p className="text-sm al-muted">{month}</p>
              <ul className="mt-2 divide-y al-hair">
                {items.map((item) => (
                  <li key={item.date} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span>
                      {longDay(item.date)} <span className="al-muted">· {nameOf(store, item.customerId)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {item.status === "booked" ? (
                        <span className="al-chip bg-[var(--al-tint-green)]">Booked{item.depositPence ? ` · ${formatMoney(item.depositPence)} deposit` : ""}</span>
                      ) : (
                        <>
                          <span className="al-chip bg-[var(--al-tint-cream)]">Held until {item.holdUntil ? longDay(item.holdUntil).replace(/ \d{4}$/, "") : "—"}</span>
                          <button type="button" className="al-link text-sm" onClick={() => tellAlbie(`Release the hold on ${longDay(item.date)}`)}>
                            Release
                          </button>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <section className="al-card p-5">
        <h2 className="text-lg font-medium">Consultation calls</h2>
        <p className="mt-1 text-sm al-muted">Free 30-minute calls, weekdays 10am to 6pm. Albie offers these times to couples.</p>
        <ul className="mt-3 divide-y al-hair">
          {calls.length === 0 ? <li className="py-2 al-muted">None booked.</li> : null}
          {calls.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-2.5">
              <span>{nameOf(store, item.customerId)}</span>
              <span className="text-sm al-muted">{formatWhen(item.start)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Packages

function Packages({ store }: { store: Store }) {
  const vendor = store.vendor!;
  return (
    <div>
      <SectionTitle title="Packages" detail="Albie quotes only these. Anything else — discounts, two-day weddings, travel — comes to you." />
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {vendor.packages.map((item, index) => (
          <article key={item.id} className="al-card relative overflow-hidden p-6">
            <span
              aria-hidden
              className="al-arch absolute -right-4 bottom-0 h-24 w-16 opacity-80"
              style={{ background: ["var(--al-blue)", "var(--al-yellow)", "var(--al-green)", "var(--al-pink)"][index % 4] }}
            />
            <p className="text-sm al-muted">
              {item.hours} hours · {item.film ? "photo and film" : "photography"}
            </p>
            <h2 className="al-display mt-2 text-[26px]">{item.name}</h2>
            <p className="mt-2 max-w-[90%] al-muted">{item.includes}</p>
            <div className="mt-4 flex items-center gap-2">
              <label htmlFor={`price-${item.id}`} className="text-sm">
                £
              </label>
              <input
                id={`price-${item.id}`}
                type="number"
                min={0}
                step={50}
                className="al-field max-w-[140px] py-2"
                defaultValue={item.pricePence / 100}
                onBlur={(event) => {
                  const pounds = Number(event.target.value);
                  if (!Number.isFinite(pounds) || pounds * 100 === item.pricePence) return;
                  tellAlbie(`Change the ${item.name} to £${pounds}`);
                }}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Try as a couple

function TryAsCouple({ store }: { store: Store }) {
  const [who, setWho] = useState(() => "couple-1");
  const identity = store.identities.find((item) => item.channel === "test" && item.externalId === who);
  const conversation = store.conversations.find((item) => item.customerId === identity?.customerId && item.channel === "test");
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === conversation?.id && message.delivery === "sent")
    .map((message) => ({ id: message.id, mine: message.role === "customer", body: message.body, at: message.createdAt }));
  return (
    <div>
      <SectionTitle
        title="Try as a couple"
        detail="This stands in for WhatsApp or Instagram messages. Message Albie as a couple who’ve just got engaged. Nothing reaches a real person."
        action={
          <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => setWho(`couple-${Date.now()}`)}>
            Start as someone new
          </button>
        }
      />
      <section className="al-card mx-auto mt-5 flex h-[min(72dvh,640px)] max-w-[560px] flex-col p-5">
        <p className="text-sm al-muted">New enquiry · test line</p>
        <Thread
          key={who}
          lines={lines}
          meLabel="You"
          otherLabel="Albie"
          placeholder="Message Northlight"
          suggestions={[
            "Hi! We're getting married on 17 July 2027 in London. Are you available?",
            "Photography and video please",
            "the first",
            "How much do you charge?",
            "Can you hold the date for us?",
            "Can we get a discount?",
            "Is 12 June 2027 free?",
          ]}
          onSend={(text) =>
            update((world) => {
              handleClient(world.supplier, { text, now: new Date(), externalId: who, idempotencyKey: uid() });
            })
          }
        />
      </section>
    </div>
  );
}
