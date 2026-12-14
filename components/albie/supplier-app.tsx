"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supplierOf, update, useWorld } from "@/lib/albie/client-store";
import { formatMoney, formatWhen, uid } from "@/lib/albie/format";
import type { Enquiry, Store, SupplierKind } from "@/lib/albie/types";
import { dateStatus, eventDateFrom, handleClient, handleSupplier, longDay, nextStep, stageLabel, vendorBriefing } from "@/lib/albie/vendor";
import { SUPPLIER_ORDER, SUPPLIERS } from "@/lib/albie/vendor-profiles";
import { AgentDesk, AgentPanel, AppFrame, Caption, DeskSection, HowItWorks, Loading, OwnerTag, PageTitle, Phone, Thread, type ChatLine } from "./kit";
import { formatTime } from "@/lib/albie/format";

const HOST_TABS = ["home", "enquiries", "dates", "packages"] as const;

const STAGE: Record<Enquiry["stage"], { label: string; tint: string }> = {
  new: { label: "New", tint: "var(--al-tint-blue)" },
  quoted: { label: "Prices sent", tint: "var(--al-tint-cream)" },
  call_booked: { label: "Call booked", tint: "var(--al-tint-pink)" },
  held: { label: "On hold", tint: "var(--al-surface)" },
  booked: { label: "Booked", tint: "var(--al-tint-green)" },
  lost: { label: "Date taken", tint: "var(--al-surface)" },
};

/** Run a command through Albie, as if the owner had typed it, so the thread is the record. */
function tellAlbie(text: string) {
  update((world) => {
    const now = new Date();
    const store = supplierOf(world);
    store.messages.push({ id: uid(), conversationId: "owner", role: "owner", body: text, createdAt: now.toISOString(), delivery: "sent" });
    const reply = handleSupplier(store, text, now);
    store.messages.push({ id: uid(), conversationId: "owner", role: "agent", body: reply, createdAt: now.toISOString(), delivery: "sent" });
    store.actions.unshift({ id: uid(), at: now.toISOString(), request: text, summary: reply, ok: true });
  });
}

function nameOf(store: Store, customerId: string) {
  const name = store.customers.find((person) => person.id === customerId)?.name;
  return !name || name === "New customer" ? "New couple" : name;
}

function firstOf(store: Store, customerId: string) {
  return nameOf(store, customerId).split(/[ &]/)[0];
}

const SHORT: Record<SupplierKind, string> = { venue: "Venue", photographer: "Photographer", caterer: "Caterer", mua: "Make-up", dj: "DJ", planner: "Planner" };

function pickSupplier(kind: SupplierKind) {
  update((world) => {
    world.supplierKind = kind;
  });
}

/** Which wedding supplier you're looking at. Same Albie, different business. */
function SupplierStrip({ current }: { current: SupplierKind }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto" role="group" aria-label="Wedding supplier">
      <span className="shrink-0 text-xs al-faint">Supplier</span>
      {SUPPLIER_ORDER.map((kind) => (
        <button key={kind} type="button" aria-pressed={kind === current} className="al-chip shrink-0 border al-hair text-[13px] aria-pressed:border-transparent aria-pressed:bg-white aria-pressed:shadow-[var(--al-shadow-soft)]" onClick={() => pickSupplier(kind)}>
          {SHORT[kind]}
          <span className="hidden al-faint sm:inline">· {SUPPLIERS[kind].business}</span>
        </button>
      ))}
    </div>
  );
}

export function SupplierApp({ tab }: { tab: string }) {
  const world = useWorld();
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("k") as SupplierKind | null;
    if (asked && SUPPLIER_ORDER.includes(asked)) pickSupplier(asked);
  }, []);
  if (!world) return <Loading />;
  const store = supplierOf(world);
  const coupleView = tab === "client";
  const current = (HOST_TABS as readonly string[]).includes(tab) ? tab : "home";
  const attention = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention").length;
  const layout = coupleView ? "guest" : current === "home" ? "desk" : "page";

  const agent = (
    <AgentPanel
      status={store.policy.paused ? "Paused · enquiries will wait for you" : "Answering enquiries"}
      lines={store.messages
        .filter((message) => message.conversationId === "owner")
        .map((message) => ({ id: message.id, mine: message.role === "owner", body: message.body, at: message.createdAt }))}
      quickReplies={store.pending?.kind === "block" ? ["Offer them other times", "Cancel them", "No"] : undefined}
      suggestions={["Any new enquiries?", "Hold 22 May 2027 for Owen", "What's booked?", "Am I free on 4 September 2027?", `Change the ${store.vendor!.packages[0].name} to £${Math.round(store.vendor!.packages[0].pricePence / 100) + (store.vendor!.packages[0].perHead ? 4 : 100)}`]}
      onSend={tellAlbie}
    />
  );

  return (
    <AppFrame
      base="/albie/supplier"
      title={store.business.name}
      view={coupleView ? "guest" : "host"}
      hostLabel="Supplier"
      strip={<SupplierStrip current={world.supplierKind} />}
      guestLabel="Couple"
      guestPath="client"
      current={current}
      layout={layout}
      agent={agent}
      tabs={[
        { key: "home", label: "Today" },
        { key: "enquiries", label: "Enquiries", badge: attention },
        { key: "dates", label: "Diary" },
        { key: "packages", label: "Packages" },
      ]}
    >
      {coupleView ? <CoupleSide key={world.supplierKind} store={store} /> : null}
      {!coupleView && current === "home" ? <SupplierDesk store={store} /> : null}
      {!coupleView && current === "enquiries" ? <Enquiries store={store} /> : null}
      {!coupleView && current === "dates" ? <Diary store={store} /> : null}
      {!coupleView && current === "packages" ? <Packages store={store} /> : null}
    </AppFrame>
  );
}

// ------------------------------------------------------------------ Supplier: the desk

function stepsFor(text: string) {
  const lower = text.toLowerCase();
  if (/follow|chase|nudge/.test(lower)) return ["Finding couples who’ve gone quiet", "Writing a friendly check-in"];
  if (/hold|pencil/.test(lower)) return ["Checking the diary", "Holding the date", "Telling the couple"];
  if (/booked|deposit/.test(lower)) return ["Checking the diary", "Recording the booking"];
  if (/free|available/.test(lower)) return ["Checking the diary"];
  if (/change|price|£/.test(lower)) return ["Updating the package", "Keeping existing quotes as they are"];
  if (/enquir|leads/.test(lower)) return ["Reading this week’s enquiries"];
  return ["Reading your message", "Checking the diary"];
}

function SupplierDesk({ store }: { store: Store }) {
  const vendor = store.vendor!;
  const profile = vendor.profile;
  const now = new Date();
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === "owner")
    .map((message) => ({ id: message.id, mine: message.role === "owner", body: message.body, at: message.createdAt }));
  const thread = store.messages.filter((message) => message.conversationId === "owner");
  const did = thread.filter((message, index) => message.role === "agent" && thread[index - 1]?.role !== "owner").reverse();
  const needs = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention");
  const order: Enquiry["stage"][] = ["new", "quoted", "call_booked", "held", "booked"];
  const couples = [...vendor.enquiries].filter((item) => item.stage !== "lost").sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage) || (a.date ?? "").localeCompare(b.date ?? ""));
  const today = now.toISOString().slice(0, 10);
  const booked = vendor.dates.filter((item) => item.status === "booked" && item.date >= today).length;
  const top = vendor.packages[0];

  return (
    <>
      <AgentDesk
        title={store.business.name}
        subtitle={`${profile.label === "Make-up artist" ? "Hair and make-up" : profile.label} · ${profile.owner.name} · ${booked} ${booked === 1 ? "wedding" : "weddings"} booked`}
        briefing={vendorBriefing(store, now)}
        lines={lines}
        quickReplies={store.pending?.kind === "block" ? ["Offer them other times", "Cancel them", "No"] : []}
        chips={["Follow up with couples who’ve gone quiet", "Hold 22 May 2027 for Owen", "What's booked?", "Am I free on 4 September 2027?", `Change the ${top.name} to £${Math.round(top.pricePence / 100) + (top.perHead ? 4 : 100)}`]}
        stepsFor={stepsFor}
        onSend={tellAlbie}
      />

      <DeskSection title={needs.length ? `Needs you · ${needs.length}` : "Needs you"} note={needs.length ? undefined : "Nothing. Albie has it."}>
        <ul className="divide-y al-hair">
          {needs.map((item) => {
            const enquiry = vendor.enquiries.find((e) => e.customerId === item.customerId && e.stage !== "lost");
            const free = enquiry?.date && !dateStatus(store, enquiry.date);
            return (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="font-medium">{nameOf(store, item.customerId)}</p>
                  <p className="text-sm al-muted">{item.attentionReason}</p>
                </div>
                <div className="flex items-center gap-2">
                  {enquiry?.holdRequested && free && enquiry.date ? (
                    <button type="button" className="al-btn al-btn-dark al-btn-small" onClick={() => tellAlbie(`Hold ${longDay(enquiry.date!)} for ${firstOf(store, item.customerId)}`)}>
                      Hold the date
                    </button>
                  ) : null}
                  <Link href={`/albie/supplier/enquiries?c=${item.id}`} className="al-btn al-btn-light al-btn-small">
                    Reply
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </DeskSection>

      <DeskSection title="Couples" note={`${couples.filter((item) => item.stage !== "booked").length} open`}>
        <ul className="divide-y al-hair">
          {couples.map((item) => {
            const pkg = vendor.packages.find((p) => p.id === item.packageId);
            const next = nextStep(store, item, now);
            return (
              <li key={item.id} className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[1fr_1.15fr] sm:items-center sm:gap-6">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{nameOf(store, item.customerId)}</span>
                    <span className="al-chip" style={{ background: STAGE[item.stage].tint }}>
                      {stageLabel(store, item.stage)}
                    </span>
                  </span>
                  <span className="block text-sm al-muted">
                    {[item.date ? longDay(item.date) : "No date yet", pkg ? pkg.name : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="flex items-start gap-3 text-sm">
                  <OwnerTag who={next.who} />
                  <span className="al-muted">{next.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </DeskSection>

      <DeskSection title="Albie did">
        <ul className="divide-y al-hair">
          {did.slice(0, 6).map((item) => (
            <li key={item.id} className="grid grid-cols-[72px_1fr] gap-3 py-3 text-[15px]">
              <span className="text-sm al-faint">{formatTime(item.createdAt)}</span>
              <span>{item.body}</span>
            </li>
          ))}
        </ul>
      </DeskSection>
    </>
  );
}

// ------------------------------------------------------------------ Couple side

function CoupleSide({ store }: { store: Store }) {
  const [who, setWho] = useState("couple-1");
  const identity = store.identities.find((item) => item.channel === "test" && item.externalId === who);
  const customerId = identity?.customerId;
  const conversation = store.conversations.find((item) => item.customerId === customerId && item.channel === "test");
  const lines: ChatLine[] = store.messages
    .filter((message) => message.conversationId === conversation?.id && message.delivery === "sent")
    .map((message) => ({ id: message.id, mine: message.role === "customer", body: message.body, at: message.createdAt }));
  const enquiry = store.vendor!.enquiries.find((item) => item.customerId === customerId && item.stage !== "lost") ?? store.vendor!.enquiries.find((item) => item.customerId === customerId);
  const pkg = store.vendor!.packages.find((item) => item.id === enquiry?.packageId);
  const call = store.appointments.find((item) => item.customerId === customerId && item.status === "confirmed");
  const date = enquiry?.date ? dateStatus(store, enquiry.date) : undefined;
  const name = customerId ? nameOf(store, customerId) : "New couple";
  const told = store.messages
    .filter((message) => message.conversationId === "owner" && message.role === "agent" && customerId && message.body.includes(name))
    .slice(-2);

  const profile = store.vendor!.profile;
  const owner = profile.owner.name.split(" ")[0];
  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px_minmax(0,1fr)]">
      <HowItWorks
        steps={[
          ["A couple asks about their date", "On WhatsApp or Instagram, any time of day."],
          ["Albie checks the diary and quotes", `Only ${owner}’s packages and prices. Then offers ${profile.meeting.offer}.`],
          [`Holds and money stay with ${owner}`, "Albie never reserves a date or takes a deposit. It asks first."],
        ]}
      />
      <div>
        <div className="mb-4 flex justify-center">
          <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => setWho(`couple-${Date.now()}`)}>
            Start as a different couple
          </button>
        </div>
        <Phone name={store.business.name} subtitle="Albie · automated receptionist">
          <Thread
            key={who}
            compact
            lines={lines}
            meLabel="You"
            otherLabel="Albie"
            placeholder="Message"
            suggestions={
              !enquiry
                ? [profile.sample.opener, "Is 12 June 2027 free?", "How much do you charge?", profile.sample.question]
                : !pkg
                  ? [profile.sample.answer, profile.sample.question, "How much do you charge?"]
                  : !call
                    ? ["The first one", "Can you hold the date for us?", profile.sample.question, "Can we get a discount?"]
                    : ["Can you hold the date for us?", "How do we pay the deposit?", profile.sample.question]
            }
            onSend={(text) =>
              update((world) => {
                handleClient(supplierOf(world), { text, now: new Date(), externalId: who, idempotencyKey: uid() });
              })
            }
          />
        </Phone>
      </div>

      <aside className="space-y-5 lg:pt-12">
        <Caption>What {owner} sees</Caption>
        {enquiry ? (
          <div className="al-card p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">{name}</p>
              <span className="al-chip" style={{ background: STAGE[enquiry.stage].tint }}>
                {stageLabel(store, enquiry.stage)}
              </span>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Row label="Date" value={enquiry.date ? longDay(enquiry.date) : "—"} />
              <Row label="Diary" value={!enquiry.date ? "—" : !date ? "Free" : date.customerId === customerId ? (date.status === "booked" ? "Booked for them" : "Held for them") : "Taken by someone else"} />
              {profile.kind === "venue" ? null : <Row label="Where" value={enquiry.location ?? "—"} />}
              {profile.kind === "caterer" || profile.kind === "venue" ? <Row label="Guests" value={enquiry.guests ? String(enquiry.guests) : "—"} /> : null}
              {profile.kind === "mua" ? <Row label="Getting ready" value={enquiry.party ? `${enquiry.party} people` : "—"} /> : null}
              <Row label="Package" value={pkg ? `${pkg.name.replace(" Collection", "")}, ${formatMoney(pkg.pricePence)}` : "—"} />
              <Row label={profile.meeting.name} value={call ? formatWhen(call.start) : "—"} />
            </dl>
          </div>
        ) : (
          <p className="text-sm al-muted">Ask about a wedding date as the couple, and watch the enquiry fill in here.</p>
        )}
        {conversation?.status === "needs_attention" ? (
          <div className="rounded-[20px] bg-[var(--al-tint-cream)] p-4 text-sm">
            <p className="font-medium">Waiting for {owner}</p>
            <p className="mt-0.5 al-muted">{conversation.attentionReason}. Albie hasn’t promised anything.</p>
            <Link href={`/albie/supplier/enquiries?c=${conversation.id}`} className="al-link mt-2 inline-block">
              Answer as {owner}
            </Link>
          </div>
        ) : null}
        {told.length ? (
          <div>
            <p className="text-sm font-medium">Albie told {owner}</p>
            <ul className="mt-2 space-y-2">
              {told.map((line) => (
                <li key={line.id} className="al-bubble-agent px-3.5 py-2 text-sm">
                  {line.body}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="al-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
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
  const held = enquiry?.date ? dateStatus(store, enquiry.date) : undefined;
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

  function act(fn: (convo: Store["conversations"][number]) => void) {
    if (!selected) return;
    update((world) => {
      const convo = supplierOf(world).conversations.find((item) => item.id === selected.id);
      if (convo) fn(convo);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div>
        <PageTitle title="Enquiries" />
        <ul className="mt-4 space-y-1">
          {conversations.map((item) => {
            const row = vendor.enquiries.find((e) => e.customerId === item.customerId);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-[18px] px-4 py-3 text-left ${item.id === selected?.id ? "bg-white shadow-[var(--al-shadow-soft)]" : "hover:bg-[rgba(255,255,255,0.5)]"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{nameOf(store, item.customerId)}</span>
                    {item.status === "needs_attention" ? <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--al-yellow)]" aria-label="Needs you" /> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-sm al-muted">
                    {row?.date ? longDay(row.date).replace(/^\w+ /, "") : "No date yet"}
                    {row ? ` · ${stageLabel(store, row.stage)}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {selected ? (
        <section className="al-card flex h-[calc(100dvh-150px)] min-h-[520px] flex-col p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b al-hair pb-3">
            <div className="min-w-0">
              <h2 className="font-medium">{nameOf(store, selected.customerId)}</h2>
              <p className="text-sm al-muted">
                {[enquiry?.date ? longDay(enquiry.date) : "", enquiry?.location, pkg ? `${pkg.name.replace(" Collection", "")} ${formatMoney(pkg.pricePence)}` : ""].filter(Boolean).join(" · ") || "Details to come"}
              </p>
              {selected.status === "needs_attention" ? <p className="mt-1 text-sm">{selected.attentionReason}</p> : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {enquiry?.date && enquiry.stage !== "booked" && !held ? (
                <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => tellAlbie(`Hold ${longDay(enquiry.date!)} for ${firstOf(store, enquiry.customerId)}`)}>
                  Hold the date
                </button>
              ) : null}
              {enquiry?.date && enquiry.stage !== "booked" && (!held || held.customerId === enquiry.customerId) ? (
                <button type="button" className="al-btn al-btn-dark al-btn-small" onClick={() => tellAlbie(`${firstOf(store, enquiry.customerId)} has booked`)}>
                  Mark booked
                </button>
              ) : null}
              {selected.ownership === "agent" ? (
                <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => act((c) => (c.ownership = "team"))}>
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
            </div>
          </div>
          <Thread
            key={selected.id}
            lines={lines}
            meLabel="Albie"
            otherLabel={nameOf(store, selected.customerId)}
            placeholder="Reply as yourself"
            disabled={selected.ownership !== "team"}
            disabledNote="Albie is answering. Choose “I’ll reply myself” to step in."
            onSend={(text) =>
              update((world) => {
                const convo = supplierOf(world).conversations.find((item) => item.id === selected.id);
                if (!convo) return;
                supplierOf(world).messages.push({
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
      ) : (
        <p className="al-muted">No enquiries yet.</p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Diary

function Diary({ store }: { store: Store }) {
  const vendor = store.vendor!;
  const [check, setCheck] = useState("");
  const now = new Date();
  const asked = check ? eventDateFrom(check, now) : undefined;
  const status = asked ? dateStatus(store, asked) : undefined;
  const rows = [...vendor.dates].sort((a, b) => a.date.localeCompare(b.date));
  const calls = store.appointments.filter((item) => item.status === "confirmed" && new Date(item.end) > now).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <div className="mx-auto max-w-[860px] space-y-6">
      <PageTitle title="Diary" detail={`${vendor.profile.perDay === 1 ? "One wedding a day" : `Up to ${vendor.profile.perDay} weddings a day`}. Dates are only held or booked when you say so.`} />
      <div className="al-card flex flex-wrap items-center gap-3 p-4">
        <label htmlFor="check-date" className="text-sm font-medium">
          Is a date free?
        </label>
        <input id="check-date" className="al-field max-w-[260px] py-2" placeholder="4 September 2027" value={check} onChange={(event) => setCheck(event.target.value)} />
        {asked ? (
          <p className="text-sm">
            {longDay(asked)}: <strong className="font-medium">{status ? `${status.status === "booked" ? "booked" : "on hold"} for ${nameOf(store, status.customerId)}` : "free"}</strong>
          </p>
        ) : null}
      </div>

      <section className="al-card px-5 py-2">
        <h2 className="pt-4 font-medium">Weddings</h2>
        <ul className="divide-y al-hair">
          {rows.length === 0 ? <li className="py-3 al-muted">None yet.</li> : null}
          {rows.map((item) => (
            <li key={item.date} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                {longDay(item.date)} <span className="al-muted">· {nameOf(store, item.customerId)}</span>
              </span>
              {item.status === "booked" ? (
                <span className="al-chip bg-[var(--al-tint-green)]">Booked{item.depositPence ? ` · ${formatMoney(item.depositPence)} deposit` : ""}</span>
              ) : (
                <span className="flex items-center gap-3">
                  <span className="al-chip bg-[var(--al-tint-cream)]">Held until {item.holdUntil ? longDay(item.holdUntil).replace(/ \d{4}$/, "") : "—"}</span>
                  <button type="button" className="al-link text-sm" onClick={() => tellAlbie(`Release the hold on ${longDay(item.date)}`)}>
                    Release
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="al-card px-5 py-2">
        <h2 className="pt-4 font-medium">{vendor.profile.meeting.name}s</h2>
        <ul className="divide-y al-hair">
          {calls.length === 0 ? <li className="py-3 al-muted">None booked.</li> : null}
          {calls.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-3">
              <span>{nameOf(store, item.customerId)}</span>
              <span className="text-sm al-muted">{formatWhen(item.start)}</span>
            </li>
          ))}
        </ul>
        <p className="pb-4 text-sm al-muted">Albie offers couples {vendor.profile.meeting.offer}, in the times you’re free.</p>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Packages

function Packages({ store }: { store: Store }) {
  const vendor = store.vendor!;
  return (
    <div className="mx-auto max-w-[860px]">
      <PageTitle title="Packages" detail="Albie quotes only these. Discounts, two-day weddings and travel come to you." />
      <ul className="al-card mt-5 divide-y al-hair px-5">
        {vendor.packages.map((item) => (
          <li key={item.id} className="grid gap-3 py-5 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="font-medium">{item.name}</p>
              <p className="mt-0.5 text-sm al-muted">{item.includes}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <label htmlFor={`price-${item.id}`} className="text-sm al-muted">
                £
              </label>
              <input
                id={`price-${item.id}`}
                type="number"
                min={0}
                step={item.perHead ? 1 : 50}
                className="al-field w-[120px] py-2"
                defaultValue={item.pricePence / 100}
                onBlur={(event) => {
                  const pounds = Number(event.target.value);
                  if (!Number.isFinite(pounds) || pounds * 100 === item.pricePence) return;
                  tellAlbie(`Change the ${item.name} to £${pounds}`);
                }}
              />
              {item.perHead ? <span className="text-sm al-muted">a head</span> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
