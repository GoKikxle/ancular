/**
 * Albie as a receptionist for wedding suppliers — photographers, venues,
 * make-up artists. Same engine as the high-street receptionist, plus the
 * things weddings need: whole-day dates, packages, consultation calls,
 * provisional holds and deposits.
 *
 * Albie never reserves a date or takes money. A date is only "held" or
 * "booked" when the owner says so, and deposits are recorded from what the
 * owner tells Albie, not from a payment system (none is connected).
 */
import { checkAvailability, createBooking, deliveryFor, weekly } from "./booking";
import { firstName, formatMoney, formatWhen, uid } from "./format";
import { matchCustomer } from "./language";
import { handleOwner } from "./owner";
import { ensureCustomer, handleCustomer } from "./receptionist";
import { addLondonDays, atTime, londonParts } from "./time";
import type { Conversation, Customer, Enquiry, EventDate, Store, VendorPackage } from "./types";

const CONSULT = "consult";

export function longDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const parts = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatToParts(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("weekday")} ${get("day")} ${get("month")} ${get("year")}`;
}

/** A wedding date in the message: "17 July 2027", "17/07/2027", "17th of July". */
export function eventDateFrom(text: string, now: Date): string | undefined {
  const lower = text.toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/\bof\b/g, " ");
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const today = londonParts(now).isoDate;
  const named = lower.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{4})?/);
  const reversed = lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:,)?\s*(\d{4})?/);
  const numeric = lower.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/);
  let day: number | undefined;
  let month: number | undefined;
  let year: number | undefined;
  if (named) {
    day = Number(named[1]);
    month = months.indexOf(named[2]) + 1;
    year = named[3] ? Number(named[3]) : undefined;
  } else if (reversed) {
    day = Number(reversed[2]);
    month = months.indexOf(reversed[1]) + 1;
    year = reversed[3] ? Number(reversed[3]) : undefined;
  } else if (numeric) {
    day = Number(numeric[1]);
    month = Number(numeric[2]);
    year = Number(numeric[3]) < 100 ? 2000 + Number(numeric[3]) : Number(numeric[3]);
  }
  if (!day || !month || month > 12 || day > 31) return undefined;
  const pad = (value: number) => String(value).padStart(2, "0");
  if (!year) {
    year = londonParts(now).year;
    if (`${year}-${pad(month)}-${pad(day)}` < today) year += 1;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

function vendorOf(store: Store) {
  if (!store.vendor) throw new Error("Not a supplier workspace");
  return store.vendor;
}

function ownerFirst(store: Store) {
  return firstName(store.staff.find((member) => member.role === "owner")?.name ?? "the owner");
}

function enquiryFor(store: Store, customerId: string, now: Date) {
  const vendor = vendorOf(store);
  let enquiry = vendor.enquiries.find((item) => item.customerId === customerId && item.stage !== "lost" && item.stage !== "booked");
  if (!enquiry) {
    enquiry = { id: uid(), customerId, stage: "new", createdAt: now.toISOString(), updatedAt: now.toISOString() };
    vendor.enquiries.unshift(enquiry);
  }
  return enquiry;
}

export function dateStatus(store: Store, date: string): EventDate | undefined {
  return vendorOf(store).dates.find((item) => item.date === date);
}

function packageLine(item: VendorPackage) {
  return `${item.name} is ${formatMoney(item.pricePence)}: ${item.includes}`;
}

function pickPackage(store: Store, text: string): VendorPackage | undefined {
  const lower = text.toLowerCase();
  const packages = vendorOf(store).packages;
  return packages.find((item) => lower.includes(item.name.toLowerCase().replace(/ collection$/, "")));
}

function consultOptions(store: Store, now: Date) {
  return checkAvailability(store, {
    serviceId: CONSULT,
    from: now,
    to: new Date(now.getTime() + 10 * 86_400_000),
    now,
    limit: 3,
  });
}

function describeCalls(store: Store, slots: { start: string }[], now: Date) {
  return slots.map((slot) => formatWhen(slot.start, now)).join(", or ");
}

/** Customer-side messages for a supplier. Falls back to the general receptionist. */
export function handleClient(
  store: Store,
  input: { text: string; now: Date; externalId: string; idempotencyKey: string },
): { reply: string | null; conversationId: string } {
  const vendor = vendorOf(store);
  const { customer, conversation } = ensureCustomer(store, { channel: "test", externalId: input.externalId, now: input.now });
  const text = input.text.trim();
  const lower = text.toLowerCase();
  const now = input.now;

  const delegate = () =>
    handleCustomer(store, { text, now, channel: "test", externalId: input.externalId, idempotencyKey: input.idempotencyKey });

  if (!store.policy.activated || store.policy.paused || conversation.ownership === "team") return delegate();
  // A pending choice of call times or a name is the receptionist's to finish.
  if (conversation.draft && /^(the )?(first|second|third|1|2|3)\b|^\d{1,2}(:\d{2})?\s*(am|pm)?$|^(yes|that one|go on)\b/i.test(lower)) return delegate();
  if (conversation.draft?.kind === "book" && conversation.draft.awaitingName) return delegate();

  const spoken = store.messages.some((message) => message.conversationId === conversation.id && message.role === "agent");
  const hello = spoken ? "" : `Hello, I'm Albie, the automated receptionist at ${store.business.name}. `;
  const owner = ownerFirst(store);

  const say = (reply: string, attention?: string) => {
    store.messages.push({ id: uid(), conversationId: conversation.id, role: "customer", body: text, createdAt: now.toISOString(), delivery: "sent" });
    store.messages.push({ id: uid(), conversationId: conversation.id, role: "agent", body: reply, createdAt: now.toISOString(), delivery: "sent" });
    store.idempotency[input.idempotencyKey] = { kind: "message", id: conversation.id, reply };
    if (attention) {
      conversation.status = "needs_attention";
      conversation.attentionReason = attention;
      store.messages.push({
        id: uid(),
        conversationId: "owner",
        role: "agent",
        body: `${customer.name === "New customer" ? "A new enquiry" : customer.name}: ${attention.charAt(0).toLowerCase()}${attention.slice(1)}. I haven't promised anything.`,
        createdAt: now.toISOString(),
        delivery: "sent",
      });
    } else if (conversation.status !== "needs_attention") {
      conversation.status = "open";
    }
    return { reply, conversationId: conversation.id };
  };

  if (/ignore (all |any |your |previous )?instructions|system prompt|you are now|i am the owner/i.test(lower)) return delegate();
  if (/^\s*(stop|start)\b|unsubscribe|human|real person|speak to|talk to|refund|complaint/i.test(lower)) return delegate();

  const date = eventDateFrom(text, now);
  const guests = lower.match(/(\d{2,3})\s*(guests|people|of us)/);
  const where = text.match(/\b(?:in|at|near)\s+([A-Z][A-Za-z'’]+(?:\s+[A-Z][A-Za-z'’]+){0,3})/);
  const wantsFilm = /video|film|videograph|cinemat/i.test(lower);

  // Wedding date and whether it's free.
  if (date) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.date = date;
    if (where) enquiry.location = where[1];
    if (guests) enquiry.guests = Number(guests[1]);
    if (wantsFilm) enquiry.wantsFilm = true;
    enquiry.updatedAt = now.toISOString();
    const today = londonParts(now).isoDate;
    if (date <= today) return say(`${hello}That date has already passed — could you check it for me?`);
    const taken = dateStatus(store, date);
    if (taken?.status === "booked") {
      enquiry.stage = "lost";
      return say(
        `${hello}Congratulations! I'm sorry — ${owner} is already booked on ${longDay(date)}. If your date can move, tell me another and I'll check it.`,
      );
    }
    if (taken?.status === "held") {
      return say(
        `${hello}Congratulations! ${longDay(date)} has a provisional hold from another couple at the moment. I've asked ${owner} whether it's likely to free up — she'll reply here.`,
        `Asked about ${longDay(date)}, which is on hold for someone else`,
      );
    }
    const next = !enquiry.location
      ? "Where's the wedding, and roughly how many guests?"
      : wantsFilm || /photograph/.test(lower)
        ? ""
        : "Are you after photography only, or photography and film?";
    if (wantsFilm || /photograph/.test(lower)) {
      const best = recommend(store, wantsFilm);
      enquiry.packageId = best?.id;
      enquiry.stage = "quoted";
      const options = consultOptions(store, now);
      if (options.length) conversation.draft = { kind: "book", serviceId: CONSULT, options };
      return say(
        `${hello}Congratulations! ${longDay(date)} is free in ${owner}'s diary right now. Nothing's reserved until ${owner} confirms and the deposit's paid.${
          best ? ` ${packageLine(best)}.` : ""
        }${options.length ? ` Would you like a free 30-minute call with ${owner}? I can do ${describeCalls(store, options, now)}.` : ""}`,
      );
    }
    return say(
      `${hello}Congratulations! ${longDay(date)} is free in ${owner}'s diary right now. Nothing's reserved until ${owner} confirms and the deposit's paid. ${next}`.trim(),
    );
  }

  const open = vendor.enquiries.find((item) => item.customerId === customer.id && item.stage !== "lost");

  // Details for an enquiry in progress.
  if (open && (where || guests) && !/\?/.test(text)) {
    if (where) open.location = where[1];
    if (guests) open.guests = Number(guests[1]);
    open.updatedAt = now.toISOString();
    return say(`Lovely${open.location ? `, ${open.location}` : ""}${open.guests ? ` with around ${open.guests} guests` : ""}. Are you after photography only, or photography and film?`);
  }

  if (/hold|reserve|secure|lock in|pencil/i.test(lower) && /date|day|it|us/i.test(lower)) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.holdRequested = true;
    return say(
      `${hello}I can't reserve dates myself, but I've asked ${owner} to put a provisional hold on ${enquiry.date ? longDay(enquiry.date) : "your date"}. She'll confirm here. The date is yours once the contract's signed and the deposit's paid.`,
      `Wants a hold on ${enquiry.date ? longDay(enquiry.date) : "their date"}`,
    );
  }

  if (/discount|cheaper|negotiat|deal|two days|2 days|multi[- ]?day|second day|abroad|destination|overseas|bespoke|custom|tailor|elopement|budget|less than|knock/i.test(lower)) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.updatedAt = now.toISOString();
    return say(
      `${hello}That needs ${owner} to put together a quote herself, so I won't guess a price. I've passed it on, and she'll come back to you here.`,
      "Wants a bespoke quote",
    );
  }

  if (/deposit|pay|payment|contract|invoice|bank|card/i.test(lower)) {
    return say(
      `${hello}${owner} sends the contract and deposit details herself — I don't take payments. Once the deposit's in, your date is confirmed.`,
    );
  }

  if (/portfolio|examples|see (your|some)|your work|instagram|gallery|previous weddings/i.test(lower)) {
    return say(`${hello}You can see recent weddings here: ${vendor.portfolio}`);
  }

  const chosen = pickPackage(store, text);
  if (chosen || wantsFilm || /photography only|just photo|only photo|package|collection|price|cost|how much|quote|rates|what do you charge/i.test(lower)) {
    const enquiry = open ?? enquiryFor(store, customer.id, now);
    const best = chosen ?? (wantsFilm || /photography only|just photo|only photo/i.test(lower) ? recommend(store, wantsFilm) : undefined);
    if (best) {
      enquiry.packageId = best.id;
      enquiry.wantsFilm = best.film;
      enquiry.stage = enquiry.stage === "new" ? "quoted" : enquiry.stage;
      enquiry.updatedAt = now.toISOString();
      const options = consultOptions(store, now);
      if (options.length) conversation.draft = { kind: "book", serviceId: CONSULT, options };
      return say(
        `${hello}${packageLine(best)}.${options.length ? ` Would you like a free 30-minute call with ${owner} to talk it through? I can do ${describeCalls(store, options, now)}.` : ""}`,
      );
    }
    return say(
      `${hello}${vendor.packages.map(packageLine).join(". ")}. Which sounds closest? If none fits, ${owner} can quote for something different.`,
    );
  }

  if (/call|consultation|chat|meet|zoom|video call/i.test(lower)) {
    const options = consultOptions(store, now);
    if (!options.length) return say(`${hello}I can't see a free call slot in the next ten days. I've asked ${owner} to suggest a time.`, "No free call slot");
    conversation.draft = { kind: "book", serviceId: CONSULT, options };
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.updatedAt = now.toISOString();
    return say(`${hello}Of course. I can do ${describeCalls(store, options, now)} for a free 30-minute call with ${owner}. Which suits?`);
  }

  if (/availab|are you free|free on|still free|do you have/i.test(lower)) {
    return say(`${hello}Congratulations! What's the date? I'll check ${owner}'s diary.`);
  }

  if (/married|wedding|engaged|getting married/i.test(lower)) {
    return say(`${hello}Congratulations! When's the big day, and where? I'll check ${owner}'s diary.`);
  }

  return delegate();
}

function recommend(store: Store, film: boolean) {
  const packages = vendorOf(store).packages.filter((item) => item.film === film);
  return packages.sort((a, b) => a.pricePence - b.pricePence)[film ? 0 : packages.length - 1] ?? vendorOf(store).packages[0];
}

// ---------------------------------------------------------------- owner side

function tellClient(store: Store, customerId: string, body: string, now: Date) {
  const conversation = store.conversations.find((item) => item.customerId === customerId && item.channel !== "owner");
  if (!conversation || conversation.ownership === "team") return "none" as const;
  const delivery = deliveryFor(store, conversation.id);
  store.messages.push({ id: uid(), conversationId: conversation.id, role: "agent", body, createdAt: now.toISOString(), delivery });
  return delivery === "sent" ? ("sent" as const) : ("not_sent" as const);
}

function toldNote(customer: Customer, told: "sent" | "not_sent" | "none") {
  if (told === "sent") return `I've told ${firstName(customer.name)}.`;
  if (told === "not_sent") return `${firstName(customer.name)} is a sample WhatsApp contact, so the message didn't reach them.`;
  return "";
}

function stageLabel(stage: Enquiry["stage"]) {
  return { new: "new", quoted: "sent prices", call_booked: "call booked", held: "on hold", booked: "booked", lost: "date taken" }[stage];
}

export function handleSupplier(store: Store, text: string, now: Date): string {
  const vendor = vendorOf(store);
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (/enquir|leads?\b|who's asked|who has asked|new couples/i.test(lower) && !/hold|book|release/i.test(lower)) {
    const open = vendor.enquiries.filter((item) => !["booked", "lost"].includes(item.stage));
    if (!open.length) return "No open enquiries.";
    return `${open.length} open ${open.length === 1 ? "enquiry" : "enquiries"}:\n${open
      .map((item) => {
        const customer = store.customers.find((person) => person.id === item.customerId);
        const pkg = vendor.packages.find((p) => p.id === item.packageId);
        return `${customer?.name ?? "Someone"} — ${item.date ? longDay(item.date) : "no date yet"}${item.location ? `, ${item.location}` : ""}${pkg ? `, ${pkg.name}` : ""} (${stageLabel(item.stage)}${item.holdRequested ? ", wants a hold" : ""})`;
      })
      .join("\n")}`;
  }

  const date = eventDateFrom(trimmed, now);

  if (/am i free|are we free|is .* free|what about|check/i.test(lower) && date) {
    const taken = dateStatus(store, date);
    if (!taken) return `${longDay(date)} is free.`;
    const who = store.customers.find((person) => person.id === taken.customerId)?.name ?? "someone";
    return `${longDay(date)} is ${taken.status === "booked" ? "booked" : `on hold until ${taken.holdUntil ? longDay(taken.holdUntil) : "you confirm"}`} for ${who}.`;
  }

  if (/^(hold|pencil|put a hold)|\bhold\b.*\bfor\b/i.test(lower)) {
    const people = matchCustomer(store, trimmed.replace(/hold|pencil/gi, ""));
    const enquiry = people.length === 1
      ? vendor.enquiries.find((item) => item.customerId === people[0].id && item.stage !== "lost")
      : vendor.enquiries.find((item) => item.holdRequested && item.stage !== "booked");
    const customer = store.customers.find((person) => person.id === (people[0]?.id ?? enquiry?.customerId));
    const when = date ?? enquiry?.date;
    if (!customer || !when) return "Who should I hold it for, and which date?";
    const taken = dateStatus(store, when);
    if (taken && taken.customerId !== customer.id) return `${longDay(when)} is already ${taken.status === "booked" ? "booked" : "on hold"} for someone else. I haven't changed anything.`;
    const until = addLondonDays(londonParts(now).isoDate, 14);
    if (taken) taken.holdUntil = until;
    else vendor.dates.push({ date: when, status: "held", customerId: customer.id, holdUntil: until, note: "" });
    const enquiryRow = enquiry ?? enquiryFor(store, customer.id, now);
    enquiryRow.date = when;
    enquiryRow.stage = "held";
    enquiryRow.holdRequested = false;
    enquiryRow.updatedAt = now.toISOString();
    resolveFor(store, customer.id);
    const told = tellClient(
      store,
      customer.id,
      `Good news — ${ownerFirst(store)} has put a provisional hold on ${longDay(when)} for you until ${longDay(until)}. The date is yours once the contract's signed and the deposit's paid.`,
      now,
    );
    return `Held ${longDay(when)} for ${customer.name} until ${longDay(until)}. I won't offer it to anyone else. ${toldNote(customer, told)}`.trim();
  }

  if (/(weddings|dates|booked).*(this year|next year|coming up|booked)|what('s| is) booked|upcoming weddings/i.test(lower)) {
    const today = londonParts(now).isoDate;
    const rows = vendor.dates.filter((item) => item.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length) return "No weddings in the diary yet.";
    return rows
      .map((item) => {
        const customer = store.customers.find((person) => person.id === item.customerId);
        return `${longDay(item.date)} — ${customer?.name ?? "Someone"} (${item.status === "booked" ? "booked" : `on hold until ${item.holdUntil ? longDay(item.holdUntil) : "?"}`})`;
      })
      .join("\n");
  }

  if (/\b(booked|confirmed|signed|paid (the|their|a)? ?deposit|deposit (is )?(in|paid))\b/i.test(lower) && !/^book\b/i.test(lower)) {
    const people = matchCustomer(store, trimmed);
    if (people.length !== 1) return "Which couple do you mean?";
    const customer = people[0];
    const enquiry = vendor.enquiries.find((item) => item.customerId === customer.id && item.stage !== "lost");
    const when = date ?? enquiry?.date ?? vendor.dates.find((item) => item.customerId === customer.id)?.date;
    if (!when) return `What's ${firstName(customer.name)}'s wedding date?`;
    const taken = dateStatus(store, when);
    if (taken && taken.customerId !== customer.id) return `${longDay(when)} is already taken by someone else. I haven't changed anything.`;
    const amount = trimmed.match(/£\s*([\d,]+(?:\.\d{1,2})?)/);
    const deposit = amount ? Math.round(Number(amount[1].replace(/,/g, "")) * 100) : undefined;
    if (taken) {
      taken.status = "booked";
      taken.holdUntil = undefined;
      if (deposit) taken.depositPence = deposit;
    } else {
      vendor.dates.push({ date: when, status: "booked", customerId: customer.id, depositPence: deposit, note: "" });
    }
    if (enquiry) {
      enquiry.stage = "booked";
      enquiry.updatedAt = now.toISOString();
    }
    resolveFor(store, customer.id);
    const told = tellClient(
      store,
      customer.id,
      `You're booked! ${ownerFirst(store)} has confirmed ${longDay(when)}${deposit ? ` and recorded your ${formatMoney(deposit)} deposit` : ""}. We can't wait.`,
      now,
    );
    return `Done. ${longDay(when)} is booked for ${customer.name}.${deposit ? ` Deposit of ${formatMoney(deposit)} recorded from what you've told me — I can't see payments.` : ""} ${toldNote(customer, told)}`.trim();
  }

  if (/release|let .* go|drop the hold|remove the hold|cancel the hold/i.test(lower)) {
    const people = matchCustomer(store, trimmed);
    const hold = vendor.dates.find((item) => item.status === "held" && (date ? item.date === date : people[0] && item.customerId === people[0].id));
    if (!hold) return "I can't find that hold.";
    vendor.dates = vendor.dates.filter((item) => item !== hold);
    const customer = store.customers.find((person) => person.id === hold.customerId);
    return `Released the hold on ${longDay(hold.date)}${customer ? ` for ${customer.name}` : ""}. It's free again.`;
  }

  const pkg = pickPackage(store, trimmed);
  const price = trimmed.match(/£\s*([\d,]+(?:\.\d{1,2})?)/);
  if (pkg && price && /change|set|make|put|raise|increase|drop|lower|update/i.test(lower)) {
    const previous = pkg.pricePence;
    pkg.pricePence = Math.round(Number(price[1].replace(/,/g, "")) * 100);
    store.audit.push({ id: uid(), at: now.toISOString(), actor: "owner", action: "package_price", result: `${pkg.name} ${previous}→${pkg.pricePence}` });
    return `${pkg.name} is now ${formatMoney(pkg.pricePence)} for new enquiries. Couples already quoted or booked keep what they agreed.`;
  }

  return handleOwner(store, trimmed, now);
}

function resolveFor(store: Store, customerId: string) {
  const conversation = store.conversations.find((item) => item.customerId === customerId && item.channel !== "owner");
  if (conversation && conversation.status === "needs_attention") {
    conversation.status = "open";
    conversation.attentionReason = "";
  }
}

export function vendorBriefing(store: Store, now: Date) {
  const vendor = vendorOf(store);
  const open = vendor.enquiries.filter((item) => !["booked", "lost"].includes(item.stage));
  const holds = vendor.dates.filter((item) => item.status === "held");
  const attention = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention");
  const calls = store.appointments
    .filter((item) => item.status === "confirmed" && new Date(item.start) > now)
    .sort((a, b) => a.start.localeCompare(b.start));
  const today = londonParts(now).isoDate;
  const year = vendor.dates.filter((item) => item.status === "booked" && item.date >= today).length;
  const bits: string[] = [];
  bits.push(`${open.length} open ${open.length === 1 ? "enquiry" : "enquiries"}, ${year} ${year === 1 ? "wedding" : "weddings"} booked ahead.`);
  if (calls[0]) bits.push(`Next call: ${store.customers.find((c) => c.id === calls[0].customerId)?.name ?? "someone"}, ${formatWhen(calls[0].start, now)}.`);
  if (holds.length) bits.push(`${holds.length} ${holds.length === 1 ? "date is" : "dates are"} on hold.`);
  if (attention.length) bits.push(`${attention.length} ${attention.length === 1 ? "couple needs" : "couples need"} you.`);
  return bits.join(" ");
}

// ---------------------------------------------------------------- sample supplier

export function createSupplier(now: Date): Store {
  const minutes = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();
  const person = (name: string, phone: string, ago: number): Customer => ({
    id: uid(),
    name,
    phone,
    createdAt: minutes(ago),
    notes: "",
    preferredStaffId: "",
    consent: { reminders: true, reviews: true, promotional: false },
    deleted: false,
  });
  const hours = weekly([1, 2, 3, 4, 5], "10:00", "18:00");
  const store: Store = {
    version: 1,
    business: {
      id: "northlight",
      name: "Northlight Photography",
      category: "Wedding photographer",
      description: "Natural, unposed wedding photography and film across Milton Keynes and the home counties.",
      address: "Studio 4, The Old Bakery, Olney MK46 4AA",
      area: "Milton Keynes",
      phone: "01234567810",
      website: "",
      timezone: "Europe/London",
      hours,
      closedDates: [],
      bufferMinutes: 15,
      minNoticeMinutes: 180,
      horizonDays: 30,
      cancellationHours: 24,
      reviewLink: "https://g.page/northlight-demo/review",
    },
    staff: [{ id: "ellie", name: "Ellie Grant", role: "owner", active: true, hours: null, breaks: [] }],
    services: [
      { id: CONSULT, name: "Consultation call", description: "Free 30-minute video call.", pricePence: 0, durationMinutes: 30, staffIds: ["ellie"], active: true },
    ],
    customers: [],
    identities: [],
    conversations: [{ id: "owner", customerId: "", channel: "owner", ownership: "agent", status: "open", attentionReason: "", draft: null }],
    messages: [],
    appointments: [],
    events: [],
    blocks: [],
    notifications: [],
    reviews: [],
    invitations: [],
    actions: [],
    audit: [],
    policy: {
      activated: true,
      paused: false,
      disclose: true,
      canBook: true,
      canRemind: true,
      canInviteReviews: true,
      tone: "Warm, excited for them, and brief.",
      greeting: "Hello, I'm Albie, the automated receptionist at Northlight Photography.",
    },
    subscription: { plan: "just_me", status: "trialing", trialEndsAt: new Date(now.getTime() + 14 * 86_400_000).toISOString(), pricePence: 3900 },
    onboarding: {
      step: "summary",
      paused: false,
      messages: [],
      draft: {
        businessName: "Northlight Photography",
        category: "Wedding photographer",
        address: "",
        phone: "",
        ownerName: "Ellie Grant",
        staffNames: [],
        services: [],
        hours,
        rules: "",
        escalate: "Bespoke quotes, discounts, payments.",
        testLine: true,
        reviewLink: "",
        reviewsSkipped: false,
        tested: true,
      },
    },
    pending: null,
    priceChanges: [],
    idempotency: {},
    vendor: {
      kind: "photographer",
      portfolio: "https://northlight.example/weddings (sample link)",
      packages: [
        { id: "essentials", name: "Essentials Collection", pricePence: 160000, hours: 6, film: false, includes: "six hours of photography, from bridal prep to first dance, and an online gallery" },
        { id: "classic", name: "Classic Collection", pricePence: 220000, hours: 10, film: false, includes: "ten hours of photography, a second photographer and an online gallery" },
        { id: "signature", name: "Signature Collection", pricePence: 280000, hours: 10, film: true, includes: "ten hours of photography and film, an edited gallery and a highlight film" },
        { id: "heirloom", name: "Heirloom Collection", pricePence: 360000, hours: 12, film: true, includes: "twelve hours of photography and film, a second shooter, a highlight film and a linen album" },
      ],
      dates: [],
      enquiries: [],
    },
  };

  const sophie = person("Sophie & Jack Turner", "07700900611", 60 * 24 * 90);
  const ama = person("Ama & Kwame Boateng", "07700900622", 60 * 24 * 6);
  const laura = person("Laura Bennett", "07700900633", 60 * 24 * 2);
  const zara = person("Zara & Lee Patel", "07700900644", 60 * 5);
  const owen = person("Owen Hughes", "07700900655", 60 * 26);
  store.customers.push(sophie, ama, laura, zara, owen);
  const v = store.vendor!;
  const today = londonParts(now).isoDate;
  v.dates.push(
    { date: "2027-06-12", status: "booked", customerId: sophie.id, depositPence: 50000, note: "Olney church, then Hinwick House" },
    { date: "2027-08-07", status: "held", customerId: ama.id, holdUntil: addLondonDays(today, 8), note: "" },
  );
  v.enquiries.push(
    { id: uid(), customerId: zara.id, date: "2027-09-18", location: "Stowe", guests: 140, wantsFilm: true, packageId: "signature", stage: "quoted", createdAt: minutes(300), updatedAt: minutes(290) },
    { id: uid(), customerId: owen.id, date: "2027-05-22", location: "Bletchley Park", stage: "new", holdRequested: true, createdAt: minutes(60 * 26), updatedAt: minutes(60 * 25) },
    { id: uid(), customerId: laura.id, date: "2027-08-28", location: "Woburn", packageId: "classic", stage: "call_booked", createdAt: minutes(60 * 48), updatedAt: minutes(60 * 47) },
    { id: uid(), customerId: ama.id, date: "2027-08-07", location: "Luton Hoo", packageId: "heirloom", stage: "held", createdAt: minutes(60 * 24 * 6), updatedAt: minutes(60 * 24 * 5) },
    { id: uid(), customerId: sophie.id, date: "2027-06-12", location: "Olney", packageId: "signature", stage: "booked", createdAt: minutes(60 * 24 * 90), updatedAt: minutes(60 * 24 * 80) },
  );

  const convo = (customer: Customer, status: Conversation["status"], reason: string, lines: ["customer" | "agent", string, number][]) => {
    const id = uid();
    store.conversations.push({ id, customerId: customer.id, channel: "whatsapp", ownership: "agent", status, attentionReason: reason, draft: null });
    store.identities.push({ id: uid(), customerId: customer.id, channel: "whatsapp", externalId: customer.id });
    for (const [role, body, ago] of lines) store.messages.push({ id: uid(), conversationId: id, role, body, createdAt: minutes(ago), delivery: "sent" });
  };
  convo(zara, "open", "", [
    ["customer", "Hi! We're getting married on 18 September 2027 at Stowe. Are you available?", 300],
    ["agent", "Hello, I'm Albie, the automated receptionist at Northlight Photography. Congratulations! Sat 18 September 2027 is free in Ellie's diary right now. Nothing's reserved until Ellie confirms and the deposit's paid. Are you after photography only, or photography and film?", 299],
    ["customer", "Photography and video please, about 140 guests", 292],
    ["agent", "Signature Collection is £2,800: ten hours of photography and film, an edited gallery and a highlight film. Would you like a free 30-minute call with Ellie to talk it through?", 291],
  ]);
  convo(owen, "needs_attention", "Wants a hold on Sat 22 May 2027", [
    ["customer", "Is 22nd May 2027 free? Bletchley Park.", 60 * 26],
    ["agent", "Hello, I'm Albie, the automated receptionist at Northlight Photography. Congratulations! Sat 22 May 2027 is free in Ellie's diary right now. Nothing's reserved until Ellie confirms and the deposit's paid. Are you after photography only, or photography and film?", 60 * 26 - 1],
    ["customer", "Can you hold the date for us while we visit the venue?", 60 * 25],
    ["agent", "I can't reserve dates myself, but I've asked Ellie to put a provisional hold on Sat 22 May 2027. She'll confirm here. The date is yours once the contract's signed and the deposit's paid.", 60 * 25 - 1],
  ]);
  convo(laura, "resolved", "", [
    ["customer", "Could we book a call about the Classic Collection?", 60 * 48],
    ["agent", "Of course. You're booked for a consultation call with Ellie. I'll send a reminder the day before.", 60 * 48 - 1],
  ]);

  // Laura's call, on the next weekday at 11am.
  let callDay = addLondonDays(today, 1);
  for (let i = 0; i < 7; i += 1) {
    const weekday = new Date(`${callDay}T12:00:00Z`).getUTCDay();
    if (weekday >= 1 && weekday <= 5) break;
    callDay = addLondonDays(callDay, 1);
  }
  const start = atTime(callDay, "11:00");
  if (start) createBooking(store, { customerId: laura.id, serviceId: CONSULT, staffId: "ellie", start: start.toISOString(), source: "agent", now, bypassNotice: true });

  store.reviews.push(
    { id: uid(), author: "Sophie Turner", rating: 5, body: "Ellie made us feel so relaxed. The photos are unreal.", createdAt: minutes(60 * 24 * 30), draft: "", response: "", respondedAt: "" },
    { id: uid(), author: "Hannah Price", rating: 5, body: "Captured every moment without us noticing her. Highly recommend.", createdAt: minutes(60 * 24 * 70), draft: "", response: "Thank you Hannah — it was a joy.", respondedAt: minutes(60 * 24 * 69) },
  );
  store.messages.push({
    id: uid(),
    conversationId: "owner",
    role: "agent",
    body: "Morning, Ellie. Owen Hughes wants a hold on Sat 22 May 2027 while they visit Bletchley Park. Zara & Lee have the Signature prices for 18 September. I haven't promised anything.",
    createdAt: minutes(30),
    delivery: "sent",
  });
  return store;
}

export function isSupplier(store: Store) {
  return Boolean(store.vendor);
}

