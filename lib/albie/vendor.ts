/**
 * Albie as a receptionist for wedding suppliers: venues, photographers,
 * caterers, make-up artists, DJs and planners. Same engine as the high-street
 * receptionist, plus what weddings need: whole-day dates, packages, a first
 * meeting (call, viewing, tasting or trial), provisional holds and deposits.
 *
 * Everything that differs between kinds of supplier comes from the profile
 * (see vendor-profiles.ts). Albie never reserves a date or takes money. A date
 * is only held or booked when the owner says so, and deposits are recorded from
 * what the owner tells Albie — no payment system is connected.
 */
import { checkAvailability, createBooking, deliveryFor, weekly } from "./booking";
import { firstName, formatMoney, formatWhen, uid } from "./format";
import { matchCustomer } from "./language";
import { handleOwner } from "./owner";
import { ensureCustomer, handleCustomer } from "./receptionist";
import { addLondonDays, atTime, londonParts, weekdayOf } from "./time";
import type { Customer, Enquiry, EventDate, Store, SupplierKind, VendorPackage } from "./types";
import { SUPPLIERS } from "./vendor-profiles";

const MEETING = "meeting";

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

export function profileOf(store: Store) {
  return vendorOf(store).profile;
}

function ownerFirst(store: Store) {
  return firstName(profileOf(store).owner.name);
}

function they(store: Store) {
  return profileOf(store).owner.pronoun;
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

/** The first hold or booking on a date. */
export function dateStatus(store: Store, date: string): EventDate | undefined {
  return vendorOf(store).dates.find((item) => item.date === date);
}

/** Whether a date can take another wedding, not counting this couple. */
function dateIsFull(store: Store, date: string, customerId?: string) {
  const vendor = vendorOf(store);
  const others = vendor.dates.filter((item) => item.date === date && item.customerId !== customerId);
  return { full: others.length >= vendor.profile.perDay, others };
}

const WORD_NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };

function partyFrom(text: string) {
  const lower = text.toLowerCase();
  if (/\bjust me\b|\bonly me\b|\bjust the bride\b/.test(lower)) return 1;
  const match = lower.match(/\b(\d|one|two|three|four|five|six|seven|eight)\s+(of us|people|bridesmaids|including me|in total|altogether)/);
  if (!match) return undefined;
  const n = WORD_NUMBERS[match[1]] ?? Number(match[1]);
  return /bridesmaids/.test(match[2]) ? n + 1 : n;
}

function guestsFrom(text: string) {
  const lower = text.toLowerCase();
  const all = [...lower.matchAll(/(\d{2,3})\s*(guests|people|for the meal|in the evening|evening|of us|day guests)?/g)]
    .filter((match) => match[2] || /about|around|roughly|approx/.test(lower))
    .map((match) => Number(match[1]))
    .filter((n) => n >= 10 && n <= 600);
  if (!all.length) return undefined;
  return { day: all[0], evening: all.length > 1 ? Math.max(...all) : undefined };
}

function packageLine(item: VendorPackage, enquiry?: Enquiry) {
  if (item.perHead) {
    const total = enquiry?.guests ? ` — about ${formatMoney(item.pricePence * enquiry.guests)} for ${enquiry.guests} guests` : "";
    return `${item.name} is ${formatMoney(item.pricePence)} a head${total}: ${item.includes}`;
  }
  return `${item.name} is ${formatMoney(item.pricePence)}: ${item.includes}`;
}

/** Work out which package a couple means, from what they've said and their date. */
function pickPackage(store: Store, text: string, enquiry?: Enquiry): VendorPackage | undefined {
  const lower = text.toLowerCase();
  const packages = vendorOf(store).packages;
  const named = packages.find((item) => lower.includes(item.name.toLowerCase().replace(/ collection$/, "")));
  if (named) return named;
  const matched = packages.find((item) => item.match && new RegExp(item.match, "i").test(lower));
  if (matched) return matched;
  const party = partyFrom(text) ?? enquiry?.party;
  if (party && packages.some((item) => item.party)) {
    const sized = [...packages].filter((item) => item.party).sort((a, b) => (a.party ?? 0) - (b.party ?? 0));
    return sized.find((item) => (item.party ?? 0) >= party) ?? sized[sized.length - 1];
  }
  if (enquiry?.date && packages.some((item) => item.days)) {
    const weekday = weekdayOf(enquiry.date);
    return packages.find((item) => item.days?.includes(weekday));
  }
  return undefined;
}

function meetingOptions(store: Store, now: Date) {
  return checkAvailability(store, { serviceId: MEETING, from: now, to: new Date(now.getTime() + 14 * 86_400_000), now, limit: 3 });
}

function describeSlots(slots: { start: string }[], now: Date) {
  return slots.map((slot) => formatWhen(slot.start, now)).join(", or ");
}

/** Customer-side messages for a supplier. Falls back to the general receptionist. */
export function handleClient(
  store: Store,
  input: { text: string; now: Date; externalId: string; idempotencyKey: string; name?: string },
): { reply: string | null; conversationId: string } {
  const vendor = vendorOf(store);
  const profile = vendor.profile;
  const { customer, conversation } = ensureCustomer(store, { channel: "test", externalId: input.externalId, now: input.now, name: input.name });
  const text = input.text.trim();
  const lower = text.toLowerCase();
  const now = input.now;
  const owner = ownerFirst(store);
  const pronoun = they(store);
  const self = pronoun === "she" ? "herself" : "himself";

  const delegate = () => {
    const result = handleCustomer(store, { text, now, channel: "test", externalId: input.externalId, idempotencyKey: input.idempotencyKey });
    // A first meeting booked through the receptionist moves the enquiry on.
    const open = vendor.enquiries.find((item) => item.customerId === customer.id && ["new", "quoted"].includes(item.stage));
    if (open && store.appointments.some((item) => item.customerId === customer.id && item.serviceId === MEETING && item.status === "confirmed")) {
      open.stage = "call_booked";
    }
    return result;
  };

  if (!store.policy.activated || store.policy.paused || conversation.ownership === "team") return delegate();
  // Picking one of the offered times, or giving a name, is the receptionist's to finish.
  if (conversation.draft && /^(the )?(first|second|third|1|2|3)\b|^\d{1,2}(:\d{2})?\s*(am|pm)?$|^(yes|that one|go on)\b/i.test(lower)) return delegate();
  if (conversation.draft?.kind === "book" && conversation.draft.awaitingName) return delegate();

  const spoken = store.messages.some((message) => message.conversationId === conversation.id && message.role === "agent");
  const hello = spoken ? "" : `Hello, I'm Albie, the automated receptionist at ${store.business.name}. `;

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
        body: `${customer.name === "New customer" ? "A new couple" : customer.name}: ${attention.charAt(0).toLowerCase()}${attention.slice(1)}. I haven't promised anything.`,
        createdAt: now.toISOString(),
        delivery: "sent",
      });
    } else if (conversation.status !== "needs_attention") {
      conversation.status = "open";
    }
    return { reply, conversationId: conversation.id };
  };

  /** Quote a package and offer the first meeting. */
  const quote = (enquiry: Enquiry, pkg: VendorPackage, lead = "") => {
    enquiry.packageId = pkg.id;
    if (enquiry.stage === "new") enquiry.stage = "quoted";
    enquiry.updatedAt = now.toISOString();
    const options = meetingOptions(store, now);
    if (options.length) conversation.draft = { kind: "book", serviceId: MEETING, options };
    const extra = pkg.party && enquiry.party && enquiry.party > pkg.party ? " Each extra person is £95." : "";
    return `${lead}${packageLine(pkg, enquiry)}.${extra}${options.length ? ` Would you like ${profile.meeting.offer} with ${owner}? I can do ${describeSlots(options, now)}.` : ""}`;
  };

  /** Anything about the numbers that doesn't fit the venue. */
  const capacityNote = (enquiry: Enquiry) => {
    const cap = profile.capacity;
    if (!cap || !enquiry.guests || enquiry.guests <= cap.seated) return "";
    return ` Just so you know, the barn seats ${cap.seated} for the meal and ${cap.evening} in the evening.`;
  };

  if (/ignore (all |any |your |previous )?instructions|system prompt|you are now|i am the owner/i.test(lower)) return delegate();
  if (/^\s*(stop|start)\b|unsubscribe|human|real person|speak to|talk to|refund|complaint/i.test(lower)) return delegate();

  const date = eventDateFrom(text, now);
  const guests = guestsFrom(text);
  const party = partyFrom(text);
  const where = text.match(/\b(?:in|at|near)\s+([A-Z][A-Za-z'’]+(?:\s+[A-Z][A-Za-z'’]+){0,3})/);

  // A wedding date, and whether it's free.
  if (date) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.date = date;
    if (where) enquiry.location = where[1];
    if (guests) enquiry.guests = guests.day;
    if (party) enquiry.party = party;
    enquiry.updatedAt = now.toISOString();
    if (date <= londonParts(now).isoDate) return say(`${hello}That date has already passed — could you check it for me?`);
    const { full, others } = dateIsFull(store, date, customer.id);
    if (full) {
      if (others.some((item) => item.status === "booked")) {
        enquiry.stage = "lost";
        return say(`${hello}Congratulations! I'm sorry — ${owner} is already booked on ${longDay(date)}. If your date can move, tell me another and I'll check it.`);
      }
      return say(
        `${hello}Congratulations! ${longDay(date)} has a provisional hold from another couple at the moment. I've asked ${owner} whether it's likely to free up — ${pronoun}'ll reply here.`,
        `Asked about ${longDay(date)}, which is on hold for someone else`,
      );
    }
    const intro = `${hello}Congratulations! ${longDay(date)} is free in ${owner}'s diary right now. Nothing's reserved until ${owner} confirms and the deposit's paid.${capacityNote(enquiry)}`;
    const pkg = pickPackage(store, text, enquiry);
    const ready = profile.kind === "venue" ? Boolean(guests) : profile.kind === "caterer" ? Boolean(guests) && Boolean(pkg?.match && new RegExp(pkg.match, "i").test(lower)) : Boolean(pkg);
    if (pkg && ready) return say(quote(enquiry, pkg, `${intro} `));
    return say(`${intro} ${profile.ask}`);
  }

  const open = vendor.enquiries.find((item) => item.customerId === customer.id && item.stage !== "lost");

  // Answers to Albie's question: guest numbers, party size, the kind of package.
  if (open && !/\?\s*$/.test(text)) {
    if (where) open.location = where[1];
    if (guests) open.guests = guests.day;
    if (party) open.party = party;
    const pkg = pickPackage(store, text, open);
    if (pkg) return say(quote(open, pkg, open.guests && profile.capacity ? `Lovely.${capacityNote(open)} ` : ""));
    if (guests || party || where) {
      open.updatedAt = now.toISOString();
      if (profile.kind === "caterer") return say(`Lovely. ${vendor.packages.map((item) => packageLine(item, open)).join(". ")}. Which sounds closest?`);
      return say(`Lovely. ${profile.ask}`);
    }
  }

  for (const faq of profile.faqs) {
    if (new RegExp(faq.match, "i").test(lower)) return say(`${hello}${faq.answer}`);
  }

  if (/hold|reserve|secure|lock in|pencil/i.test(lower) && /date|day|it|us/i.test(lower)) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.holdRequested = true;
    return say(
      `${hello}I can't reserve dates myself, but I've asked ${owner} to put a provisional hold on ${enquiry.date ? longDay(enquiry.date) : "your date"}. ${pronoun === "she" ? "She" : "He"}'ll confirm here. The date is yours once the contract's signed and the deposit's paid.`,
      `Wants a hold on ${enquiry.date ? longDay(enquiry.date) : "their date"}`,
    );
  }

  if (/discount|cheaper|negotiat|deal|two days|2 days|multi[- ]?day|second day|abroad|destination|overseas|bespoke|custom|tailor|elopement|budget|less than|knock|travel|miles|how far/i.test(lower)) {
    const enquiry = enquiryFor(store, customer.id, now);
    enquiry.updatedAt = now.toISOString();
    const travel = profile.travel && /travel|miles|how far/i.test(lower) ? `${profile.travel} ` : "";
    return say(
      `${hello}${travel}That needs ${owner} to put together a quote ${self}, so I won't guess a price. I've passed it on, and ${pronoun}'ll come back to you here.`,
      "Wants a bespoke quote",
    );
  }

  if (/deposit|pay|payment|contract|invoice|bank|card/i.test(lower)) {
    return say(`${hello}${owner} sends the contract and deposit details ${self} — I don't take payments. Once the deposit's in, your date is confirmed.`);
  }

  if (new RegExp(profile.portfolio.match, "i").test(lower)) return say(`${hello}${profile.portfolio.answer}`);

  const pkg = pickPackage(store, text, open);
  if (pkg || /package|collection|menu|price|cost|how much|quote|rates|what do you charge/i.test(lower)) {
    const enquiry = open ?? enquiryFor(store, customer.id, now);
    if (pkg) return say(quote(enquiry, pkg, hello));
    return say(`${hello}${vendor.packages.map((item) => packageLine(item, enquiry)).join(". ")}. Which sounds closest? If none fits, ${owner} can quote for something different.`);
  }

  if (/call|consultation|chat|meet|zoom|viewing|view|visit|look round|show round|tour|tasting|taste|trial/i.test(lower)) {
    const options = meetingOptions(store, now);
    if (!options.length) return say(`${hello}I can't see a free time in the next fortnight. I've asked ${owner} to suggest one.`, `No free ${profile.meeting.name.toLowerCase()} slot`);
    conversation.draft = { kind: "book", serviceId: MEETING, options };
    enquiryFor(store, customer.id, now).updatedAt = now.toISOString();
    return say(`${hello}Of course. I can do ${describeSlots(options, now)} for ${profile.meeting.offer} with ${owner}. Which suits?`);
  }

  if (/availab|are you free|free on|still free|do you have/i.test(lower)) return say(`${hello}Congratulations! What's the date? I'll check ${owner}'s diary.`);
  if (/married|wedding|engaged|getting married/i.test(lower)) return say(`${hello}Congratulations! When's the big day, and where? I'll check ${owner}'s diary.`);

  return delegate();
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

export function stageLabel(store: Store, stage: Enquiry["stage"]) {
  const meeting = profileOf(store).meeting.name;
  return { new: "New", quoted: "Prices sent", call_booked: `${meeting} booked`, held: "On hold", booked: "Booked", lost: "Date taken" }[stage];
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
        const name = !customer || customer.name === "New customer" ? "A new couple" : customer.name;
        return `${name} — ${item.date ? longDay(item.date) : "no date yet"}${item.location ? `, ${item.location}` : ""}${pkg ? `, ${pkg.name}` : ""} (${stageLabel(store, item.stage).toLowerCase()}${item.holdRequested ? ", wants a hold" : ""})`;
      })
      .join("\n")}`;
  }

  const date = eventDateFrom(trimmed, now);

  if (/am i free|are we free|is .* free|what about|check/i.test(lower) && date) {
    const { full, others } = dateIsFull(store, date);
    if (!others.length) return `${longDay(date)} is free.`;
    const names = others.map((item) => `${store.customers.find((person) => person.id === item.customerId)?.name ?? "someone"} (${item.status === "booked" ? "booked" : "on hold"})`);
    return `${longDay(date)}: ${names.join(", ")}.${full ? " That's the day full." : ` You can still take ${vendor.profile.perDay - others.length} more.`}`;
  }

  if (/^(hold|pencil|put a hold)|\bhold\b.*\bfor\b/i.test(lower)) {
    const people = matchCustomer(store, trimmed.replace(/hold|pencil/gi, ""));
    const enquiry =
      people.length === 1
        ? vendor.enquiries.find((item) => item.customerId === people[0].id && item.stage !== "lost")
        : vendor.enquiries.find((item) => item.holdRequested && item.stage !== "booked");
    const customer = store.customers.find((person) => person.id === (people[0]?.id ?? enquiry?.customerId));
    const when = date ?? enquiry?.date;
    if (!customer || !when) return "Who should I hold it for, and which date?";
    if (dateIsFull(store, when, customer.id).full) return `${longDay(when)} is already taken. I haven't changed anything.`;
    const until = addLondonDays(londonParts(now).isoDate, 14);
    const mine = vendor.dates.find((item) => item.date === when && item.customerId === customer.id);
    if (mine) mine.holdUntil = until;
    else vendor.dates.push({ date: when, status: "held", customerId: customer.id, holdUntil: until, note: "" });
    const row = enquiry ?? enquiryFor(store, customer.id, now);
    row.date = when;
    row.stage = "held";
    row.holdRequested = false;
    row.updatedAt = now.toISOString();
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
    if (dateIsFull(store, when, customer.id).full) return `${longDay(when)} is already taken. I haven't changed anything.`;
    const amount = trimmed.match(/£\s*([\d,]+(?:\.\d{1,2})?)/);
    const deposit = amount ? Math.round(Number(amount[1].replace(/,/g, "")) * 100) : undefined;
    const mine = vendor.dates.find((item) => item.date === when && item.customerId === customer.id);
    if (mine) {
      mine.status = "booked";
      mine.holdUntil = undefined;
      if (deposit) mine.depositPence = deposit;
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

  if (/follow ?up|chase|nudge/i.test(lower)) {
    const people = matchCustomer(store, trimmed);
    const targets = (people.length ? vendor.enquiries.filter((item) => people.some((p) => p.id === item.customerId)) : vendor.enquiries.filter((item) => item.stage === "quoted")).filter(
      (item) => !["booked", "lost"].includes(item.stage),
    );
    if (!targets.length) return "Nobody's waiting on a follow-up.";
    const notes = targets.map((item) => {
      const customer = store.customers.find((person) => person.id === item.customerId)!;
      const pkg = vendor.packages.find((p) => p.id === item.packageId);
      const told = tellClient(
        store,
        customer.id,
        `Hi ${firstName(customer.name)}, just checking in about ${item.date ? longDay(item.date) : "your wedding"}${pkg ? ` and the ${pkg.name}` : ""}. Any questions, or would you like ${vendor.profile.meeting.offer} with ${ownerFirst(store)}? The date isn't held yet.`,
        now,
      );
      item.updatedAt = now.toISOString();
      return told === "sent" ? `${customer.name}: sent.` : `${customer.name}: ${toldNote(customer, told) || "no chat to send to."}`;
    });
    return `Followed up with ${targets.length} ${targets.length === 1 ? "couple" : "couples"}, no pressure, and reminded them the date isn't held.\n${notes.join("\n")}`;
  }

  const named = vendor.packages.find((item) => lower.includes(item.name.toLowerCase().replace(/ collection$/, "")));
  const price = trimmed.match(/£\s*([\d,]+(?:\.\d{1,2})?)/);
  if (named && price && /change|set|make|put|raise|increase|drop|lower|update/i.test(lower)) {
    const previous = named.pricePence;
    named.pricePence = Math.round(Number(price[1].replace(/,/g, "")) * 100);
    store.audit.push({ id: uid(), at: now.toISOString(), actor: "owner", action: "package_price", result: `${named.name} ${previous}→${named.pricePence}` });
    return `${named.name} is now ${formatMoney(named.pricePence)}${named.perHead ? " a head" : ""} for new enquiries. Couples already quoted or booked keep what they agreed.`;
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

/** What happens next for a couple, and whose move it is. */
export function nextStep(store: Store, enquiry: Enquiry, now: Date): { who: "Albie" | "You" | "—"; text: string } {
  const profile = profileOf(store);
  const owner = firstName(profile.owner.name);
  const meeting = store.appointments.find((item) => item.customerId === enquiry.customerId && item.status === "confirmed" && new Date(item.start) > now);
  const hold = vendorOf(store).dates.find((item) => item.customerId === enquiry.customerId);
  if (enquiry.stage === "booked") return { who: "—", text: "Booked. Albie sends reminders as the day gets close." };
  if (enquiry.stage === "lost") return { who: "—", text: "Their date was taken." };
  if (enquiry.holdRequested) return { who: "You", text: "Decide whether to hold their date." };
  if (meeting) return { who: "You", text: `${profile.meeting.name}, ${formatWhen(meeting.start, now)}.` };
  if (enquiry.stage === "held") return { who: "You", text: `Confirm when the deposit's in. Hold ends ${hold?.holdUntil ? longDay(hold.holdUntil).replace(/ \d{4}$/, "") : "soon"}.` };
  if (enquiry.stage === "quoted") {
    const due = addLondonDays(londonParts(new Date(enquiry.updatedAt)).isoDate, 3);
    return { who: "Albie", text: `Follows up ${due <= londonParts(now).isoDate ? "today" : `on ${longDay(due).replace(/ \d{4}$/, "")}`} if they go quiet.` };
  }
  return { who: "Albie", text: `Finding out what they need, for ${owner}.` };
}

export function vendorBriefing(store: Store, now: Date) {
  const vendor = vendorOf(store);
  const open = vendor.enquiries.filter((item) => !["booked", "lost"].includes(item.stage));
  const attention = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention");
  const next = store.appointments.filter((item) => item.status === "confirmed" && new Date(item.start) > now).sort((a, b) => a.start.localeCompare(b.start))[0];
  const bits = [`${open.length} open ${open.length === 1 ? "enquiry" : "enquiries"}.`];
  if (attention.length) bits.push(`${attention.length} ${attention.length === 1 ? "couple needs" : "couples need"} you.`);
  if (next) bits.push(`Next ${vendor.profile.meeting.name.toLowerCase()}: ${store.customers.find((c) => c.id === next.customerId)?.name ?? "someone"}, ${formatWhen(next.start, now)}.`);
  return bits.join(" ");
}

// ---------------------------------------------------------------- sample suppliers

export function createSupplier(kind: SupplierKind, now: Date): Store {
  const seed = SUPPLIERS[kind];
  const profile = seed.profile;
  const ownerId = "owner";
  const meetingDays = profile.meeting.days;
  const hours = weekly(
    meetingDays.filter((day) => day !== 6),
    profile.meeting.open,
    profile.meeting.close,
    meetingDays.includes(6) ? { open: profile.meeting.open, close: profile.meeting.close } : undefined,
  );
  const store: Store = {
    version: 1,
    business: {
      id: kind,
      name: seed.business,
      category: `Wedding ${profile.label.toLowerCase()}`,
      description: seed.description,
      address: seed.address,
      area: "Milton Keynes",
      phone: "",
      website: "",
      timezone: "Europe/London",
      hours,
      closedDates: [],
      bufferMinutes: 15,
      minNoticeMinutes: 180,
      horizonDays: 30,
      cancellationHours: 24,
      reviewLink: "",
    },
    staff: [{ id: ownerId, name: profile.owner.name, role: "owner", active: true, hours: null, breaks: [] }],
    services: [
      {
        id: MEETING,
        name: profile.meeting.name,
        description: profile.meeting.offer,
        pricePence: profile.meeting.pricePence,
        durationMinutes: profile.meeting.minutes,
        staffIds: [ownerId],
        active: true,
      },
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
      greeting: `Hello, I'm Albie, the automated receptionist at ${seed.business}.`,
    },
    subscription: { plan: "just_me", status: "trialing", trialEndsAt: new Date(now.getTime() + 14 * 86_400_000).toISOString(), pricePence: 3900 },
    onboarding: {
      step: "summary",
      paused: false,
      messages: [],
      draft: {
        businessName: seed.business,
        category: profile.label,
        address: seed.address,
        phone: "",
        ownerName: profile.owner.name,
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
    vendor: { profile, packages: seed.packages.map((item) => ({ ...item })), dates: [], enquiries: [] },
  };

  const vendor = store.vendor!;
  const today = londonParts(now).isoDate;
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  const person = (name: string, minutes: number): Customer => {
    const customer: Customer = {
      id: uid(),
      name,
      phone: "",
      createdAt: ago(minutes).toISOString(),
      notes: "",
      preferredStaffId: "",
      consent: { reminders: true, reviews: true, promotional: false },
      deleted: false,
    };
    store.customers.push(customer);
    return customer;
  };

  const sophie = person("Sophie & Jack Turner", 60 * 24 * 90);
  const ama = person("Ama & Kwame Boateng", 60 * 24 * 6);
  const laura = person("Laura Bennett", 60 * 48);
  vendor.dates.push(
    { date: "2027-06-12", status: "booked", customerId: sophie.id, depositPence: 50000, note: "" },
    { date: "2027-08-07", status: "held", customerId: ama.id, holdUntil: addLondonDays(today, 8), note: "" },
  );
  const first = seed.packages[0].id;
  const forDay = (date: string, fallback: string) => seed.packages.find((item) => item.days?.includes(weekdayOf(date)))?.id ?? fallback;
  vendor.enquiries.push(
    { id: uid(), customerId: laura.id, date: "2027-08-28", location: profile.sample.location, packageId: forDay("2027-08-28", seed.packages[1]?.id ?? first), stage: "call_booked", createdAt: ago(60 * 48).toISOString(), updatedAt: ago(60 * 47).toISOString() },
    { id: uid(), customerId: ama.id, date: "2027-08-07", location: profile.sample.location, packageId: forDay("2027-08-07", seed.packages[seed.packages.length - 1].id), stage: "held", createdAt: ago(60 * 24 * 6).toISOString(), updatedAt: ago(60 * 24 * 5).toISOString() },
    { id: uid(), customerId: sophie.id, date: "2027-06-12", location: profile.sample.location, packageId: forDay("2027-06-12", first), stage: "booked", createdAt: ago(60 * 24 * 90).toISOString(), updatedAt: ago(60 * 24 * 80).toISOString() },
  );

  // Sample conversations, written by running Albie itself so the wording matches.
  // They're marked as WhatsApp history afterwards: none of it reached anyone.
  const converse = (name: string, lines: [string, number][]) => {
    const externalId = `sample-${name}`;
    for (const [body, minutes] of lines) handleClient(store, { text: body, now: ago(minutes), externalId, idempotencyKey: uid(), name });
    const identity = store.identities.find((item) => item.externalId === externalId);
    const convo = store.conversations.find((item) => item.customerId === identity?.customerId);
    if (identity) identity.channel = "whatsapp";
    if (convo) {
      convo.channel = "whatsapp";
      convo.draft = null;
    }
  };
  converse("Zara & Lee Patel", [
    [`Hi! We're getting married on 18 September 2027 at ${profile.sample.location}. Are you available?`, 300],
    [profile.sample.answer, 290],
  ]);
  converse("Owen Hughes", [
    ["Is 22nd May 2027 free?", 60 * 26],
    ["Can you hold the date for us while we sort out the rest?", 60 * 25],
  ]);
  // The morning note below replaces Albie's individual notes to the owner.
  store.messages = store.messages.filter((message) => message.conversationId !== "owner");

  // Laura's first meeting, on the next day it can happen, an hour after opening.
  let day = addLondonDays(today, 1);
  for (let i = 0; i < 10 && !meetingDays.includes(weekdayOf(day)); i += 1) day = addLondonDays(day, 1);
  const [openHour] = profile.meeting.open.split(":").map(Number);
  const start = atTime(day, `${String(openHour + 1).padStart(2, "0")}:00`);
  if (start) createBooking(store, { customerId: laura.id, serviceId: MEETING, staffId: ownerId, start: start.toISOString(), source: "agent", now, bypassNotice: true });
  const lauraConvo = uid();
  store.conversations.push({ id: lauraConvo, customerId: laura.id, channel: "whatsapp", ownership: "agent", status: "resolved", attentionReason: "", draft: null });
  store.messages.push(
    { id: uid(), conversationId: lauraConvo, role: "customer", body: `Could we book a ${profile.meeting.name.toLowerCase()}?`, createdAt: ago(60 * 48).toISOString(), delivery: "sent" },
    { id: uid(), conversationId: lauraConvo, role: "agent", body: `Of course — you're booked in for ${profile.meeting.offer} with ${firstName(profile.owner.name)}. I'll send a reminder the day before.`, createdAt: ago(60 * 48 - 1).toISOString(), delivery: "sent" },
  );

  store.reviews.push({ id: uid(), author: "Sophie Turner", rating: 5, body: profile.sample.review, createdAt: ago(60 * 24 * 30).toISOString(), draft: "", response: "", respondedAt: "" });
  store.messages.push({
    id: uid(),
    conversationId: "owner",
    role: "agent",
    body: `Morning, ${firstName(profile.owner.name)}. Owen Hughes wants a hold on Sat 22 May 2027. Zara & Lee have your prices for 18 September. I haven't promised anything.`,
    createdAt: ago(30).toISOString(),
    delivery: "sent",
  });
  return store;
}
