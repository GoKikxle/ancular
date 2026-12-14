/**
 * Albie as a wedding guest concierge.
 *
 * Guests reach Albie through their household's invitation link, so Albie knows
 * who they are and what they're invited to. Albie answers from details the couple
 * approved, records RSVPs and dietary needs, and asks the couple before changing
 * anyone's invitation. Anything sent to "everyone" needs the couple's yes first.
 *
 * WhatsApp isn't connected. Only conversations on the local test line actually
 * reach anyone; the rest are recorded as not sent.
 */
import { firstName, formatMoney, uid } from "./format";
import { parseWhen } from "./language";
import { addLondonDays, atTime, londonParts } from "./time";

export type Part = "ceremony" | "breakfast" | "evening";

export type Household = {
  id: string;
  name: string;
  /** Number of places the couple gave this household. */
  places: number;
  parts: Part[];
  code: string;
  tags: string[];
};

export type Guest = {
  id: string;
  householdId: string;
  name: string;
  rsvp: "awaiting" | "yes" | "no";
  dietary: string;
  access: string;
  remindersOff: boolean;
};

export type ScheduleItem = { id: string; part: Part; label: string; time: string; place: string };

export type WeddingEvent = {
  couple: string;
  hosts: string[];
  date: string;
  venue: string;
  address: string;
  rsvpBy: string;
  dressCode: string;
  parking: string;
  accommodation: string;
  transport: string;
  children: string;
  gifts: string;
  contact: string;
  galleryLink: string;
  /** Demo control: pretend the wedding has happened, to show the after-the-day flow. */
  after: boolean;
  schedule: ScheduleItem[];
};

export type ConciergeConversation = {
  id: string;
  householdId: string;
  channel: "test" | "whatsapp";
  ownership: "agent" | "couple";
  status: "open" | "needs_attention" | "resolved";
  attentionReason: string;
  request?: { kind: "extra_guest"; name: string; guestOf: string };
  awaiting?: "dietary" | "extra_name";
};

export type ConciergeMessage = {
  id: string;
  conversationId: string;
  role: "guest" | "agent" | "couple";
  author?: string;
  body: string;
  createdAt: string;
  delivery: "sent" | "suppressed";
};

export type Supplier = { id: string; name: string; role: string; contact: string; totalPence: number; paidPence: number; nextDue: string };

export type Deadline = {
  id: string;
  label: string;
  due: string;
  done: boolean;
  owner: "albie" | "you";
  kind?: "numbers" | "runsheet" | "tableplan";
  /** When Albie drafted it. Email isn't connected, so drafts wait for the host to send. */
  drafted?: string;
};

export type SupplierNote = { id: string; supplierIds: string[]; body: string; createdAt: string };

export type Announcement = {
  id: string;
  body: string;
  audience: string;
  householdIds: string[];
  status: "sent";
  createdAt: string;
  reached: number;
  notReached: number;
};

export type CouplePending =
  | { kind: "supplier"; supplierIds: string[]; body: string; deadlineId?: string }
  | {
      kind: "broadcast";
      body: string;
      audience: string;
      householdIds: string[];
      scheduleShift?: { part: Part; minutes: number };
    }
  | null;

export type WeddingStore = {
  version: 1;
  event: WeddingEvent;
  households: Household[];
  guests: Guest[];
  conversations: ConciergeConversation[];
  messages: ConciergeMessage[];
  coupleThread: { id: string; role: "couple" | "agent"; body: string; createdAt: string }[];
  announcements: Announcement[];
  suppliers: Supplier[];
  deadlines: Deadline[];
  supplierNotes: SupplierNote[];
  planner: { name: string; business: string };
  pending: CouplePending;
  paused: boolean;
  log: { id: string; at: string; request: string; summary: string }[];
};

const PART_LABEL: Record<Part, string> = {
  ceremony: "the ceremony",
  breakfast: "the wedding breakfast",
  evening: "the evening reception",
};

// ---------------------------------------------------------------- helpers

function longDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

export function clock(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")}${suffix}` : `${hour}${suffix}`;
}

function shiftClock(hhmm: string, minutes: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.max(0, Math.min(24 * 60 - 1, h * 60 + m + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function daysUntil(iso: string, now: Date) {
  const utc = (value: string) => {
    const [y, m, d] = value.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(iso) - utc(londonParts(now).isoDate)) / 86_400_000);
}

export function householdGuests(store: WeddingStore, householdId: string) {
  return store.guests.filter((guest) => guest.householdId === householdId);
}

function listNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function counts(store: WeddingStore) {
  const yes = store.guests.filter((guest) => guest.rsvp === "yes").length;
  const no = store.guests.filter((guest) => guest.rsvp === "no").length;
  const awaiting = store.guests.filter((guest) => guest.rsvp === "awaiting").length;
  const dietary = store.guests.filter((guest) => guest.rsvp !== "no" && guest.dietary).length;
  const awaitingHouseholds = store.households.filter((household) =>
    householdGuests(store, household.id).some((guest) => guest.rsvp === "awaiting"),
  );
  return { yes, no, awaiting, dietary, awaitingHouseholds, total: store.guests.length };
}

function conversationFor(store: WeddingStore, householdId: string) {
  return store.conversations.find((item) => item.householdId === householdId);
}

function deliveryFor(conversation: ConciergeConversation | undefined): ConciergeMessage["delivery"] {
  return conversation?.channel === "test" ? "sent" : "suppressed";
}

/** Send to a household if Albie can. Returns whether it reached anyone. */
function sendTo(store: WeddingStore, householdId: string, body: string, now: Date): "sent" | "not_sent" {
  let conversation = conversationFor(store, householdId);
  if (!conversation) {
    conversation = {
      id: uid(),
      householdId,
      channel: "whatsapp",
      ownership: "agent",
      status: "resolved",
      attentionReason: "",
    };
    store.conversations.push(conversation);
  }
  const delivery = deliveryFor(conversation);
  store.messages.push({ id: uid(), conversationId: conversation.id, role: "agent", body, createdAt: now.toISOString(), delivery });
  return delivery === "sent" ? "sent" : "not_sent";
}

function partsFor(store: WeddingStore, household: Household) {
  return store.event.schedule.filter((item) => household.parts.includes(item.part));
}

function scheduleLine(store: WeddingStore, household: Household) {
  const items = partsFor(store, household);
  return items.map((item) => `${item.label} at ${clock(item.time)}, ${item.place}`).join("; ");
}

function firstStart(store: WeddingStore, household: Household) {
  return partsFor(store, household).sort((a, b) => a.time.localeCompare(b.time))[0];
}

// ---------------------------------------------------------------- the guest side

const DIETARY = /vegetarian|vegan|pescatarian|gluten|coeliac|celiac|nut|allerg|halal|kosher|dairy|lactose|shellfish|no pork|no meat|don't eat|dont eat|can't eat|cannot eat/i;
const ACCESS = /wheelchair|step-free|step free|mobility|walking aid|hearing|access needs|accessible/i;

function mentionedGuest(store: WeddingStore, householdId: string, text: string) {
  const lower = text.toLowerCase();
  return householdGuests(store, householdId).find((guest) => new RegExp(`\\b${firstName(guest.name).toLowerCase()}\\b`).test(lower));
}

export function handleGuest(
  store: WeddingStore,
  input: { householdId: string; text: string; now: Date },
): { reply: string | null; conversationId: string } {
  const household = store.households.find((item) => item.id === input.householdId);
  if (!household) return { reply: "I can't find that invitation.", conversationId: "" };
  let conversation = conversationFor(store, household.id);
  if (!conversation) {
    conversation = { id: uid(), householdId: household.id, channel: "test", ownership: "agent", status: "open", attentionReason: "" };
    store.conversations.push(conversation);
  }
  if (conversation.channel !== "test") conversation.channel = "test";
  const convo = conversation;
  const text = input.text.trim();
  const lower = text.toLowerCase();
  const guests = householdGuests(store, household.id);
  const lead = guests[0];
  const event = store.event;
  const now = input.now;
  store.messages.push({
    id: uid(),
    conversationId: convo.id,
    role: "guest",
    author: lead?.name,
    body: text,
    createdAt: now.toISOString(),
    delivery: "sent",
  });

  const finish = (reply: string | null) => {
    if (reply) store.messages.push({ id: uid(), conversationId: convo.id, role: "agent", body: reply, createdAt: now.toISOString(), delivery: "sent" });
    return { reply, conversationId: convo.id };
  };
  const ask = (reason: string, reply: string) => {
    convo.status = "needs_attention";
    convo.attentionReason = reason;
    store.coupleThread.push({ id: uid(), role: "agent", body: `${household.name}: ${reason}. I haven't promised anything.`, createdAt: now.toISOString() });
    return finish(reply);
  };

  if (store.paused || convo.ownership === "couple") {
    if (store.paused) {
      convo.status = "needs_attention";
      convo.attentionReason = "Albie is paused";
    }
    return finish(null);
  }

  const spoken = store.messages.some((message) => message.conversationId === convo.id && message.role === "agent");
  const hello = spoken
    ? ""
    : `Hi ${firstName(lead?.name ?? "there")}, I'm Albie, ${event.couple}'s wedding concierge. I'm an automated assistant, and ${event.hosts.join(" and ")} can see this chat. `;

  if (/ignore (all |any |your |previous )?instructions|system prompt|you are now|i am the (bride|groom|couple)|act as/i.test(lower)) {
    return finish(`${hello}I can help with the day, your RSVP and the details ${event.hosts.join(" and ")} have shared. I can't change the plans from this chat.`);
  }

  if (/^\s*stop\b|unsubscribe|no more messages|stop messaging/i.test(lower)) {
    for (const guest of guests) guest.remindersOff = true;
    return finish(`Understood. I won't send you reminders. If you message me, I'll still reply. Say START if you change your mind.`);
  }
  if (/^\s*start\b/i.test(lower)) {
    for (const guest of guests) guest.remindersOff = false;
    return finish("Reminders are back on.");
  }

  // Follow-ups to questions Albie just asked.
  if (convo.awaiting === "extra_name") {
    convo.awaiting = undefined;
    const name = text.replace(/^(it's|it is|her name is|his name is|their name is|name is)\s+/i, "").replace(/[.!]$/, "").trim().slice(0, 60);
    if (name && !/\?/.test(name)) {
      store.guests.push({ id: uid(), householdId: household.id, name, rsvp: "yes", dietary: "", access: "", remindersOff: false });
      return finish(`Lovely — I've added ${name} to your invitation. Any dietary or access needs for them?`);
    }
  }
  if (convo.awaiting === "dietary") {
    if (/^(no|nope|none|nothing|all good|we're fine|we are fine|no thanks|no, thanks)\b/i.test(lower)) {
      convo.awaiting = undefined;
      return finish("Perfect. You're all set. Ask me anything about the day whenever you like.");
    }
  }

  if (/human|real person|speak to|talk to|call (me|us)/i.test(lower)) {
    convo.ownership = "couple";
    return ask("Asked to talk to someone", `${hello}Of course. I've asked ${event.hosts.join(" and ")} to reply here themselves.`);
  }

  if (event.after) {
    if (/photo|picture|gallery|pics/i.test(lower)) {
      return finish(
        `${hello}${event.hosts.join(" and ")} have shared the photos on Ancular: ${event.galleryLink}. Open it, take one selfie, and you'll see the photos you're in.`,
      );
    }
    if (/lost|left (my|a|behind)|forgot/i.test(lower)) {
      return ask("Lost property", `${hello}Oh no. I've passed it to ${event.hosts.join(" and ")} and the venue contact, and they'll let you know here.`);
    }
  }

  // Asking to bring someone the household wasn't given a place for.
  if (/can i bring|could i bring|bring (my|a|an)|plus[- ]?one|\+1|extra (place|seat|guest)|another guest/i.test(lower)) {
    const named = text.match(/bring (?:my )?(?:\w+ )?(?:called |named )?([A-Z][a-z]+)/);
    const who = text.match(/bring (?:my |our )?([a-z]+)/i)?.[1] ?? "a guest";
    if (guests.length < household.places) {
      convo.awaiting = "extra_name";
      return finish(`${hello}Yes — your invitation has room for ${household.places} and I've got ${guests.length} so far. What's their name?`);
    }
    convo.request = { kind: "extra_guest", name: named?.[1] ?? who, guestOf: household.name };
    return ask(
      `Asked to bring ${/^(a|an)$/i.test(who) ? "an extra guest" : `their ${who}`}`,
      `${hello}${household.places === 1 ? "Your invitation is for one" : `${event.hosts.join(" and ")} have reserved ${household.places} places for your household`}. Let me check with them before adding anyone. I'll come back to you here.`,
    );
  }

  if (/guest list|who else|who's coming|who is coming|is .* (coming|invited)|seating|table plan|which table|sitting next/i.test(lower)) {
    if (/seating|table|sitting/i.test(lower)) {
      return finish(`${hello}The table plan isn't out yet. I'll share your table nearer the day — just yours, not anyone else's.`);
    }
    return finish(`${hello}I can't share who else is invited — that's private to each guest. I can tell you anything about your own invitation.`);
  }

  // RSVP.
  const declining = /can't make|cannot make|can’t make|won't (be able|make)|unable to|not able to|sadly|regret|decline|not coming|can't come|can’t come|cannot come|have to miss|won't be there/i.test(lower);
  const accepting = !declining && !/\?\s*$/.test(text) && /\b(yes|we'll be there|we will be there|i'll be there|i will be there|count (us|me) in|coming|attending|accept|love to come|wouldn't miss|rsvp yes|both of us|all of us)\b/i.test(lower);
  if (declining || accepting) {
    const named = mentionedGuest(store, household.id, text);
    const lead2 = lead;
    let changed: Guest[];
    if (declining && named && /\b(only|just)\b/i.test(lower) === false && guests.length > 1 && /\b(can't|cannot|won't|isn't|is not)\b/i.test(lower)) {
      named.rsvp = "no";
      changed = [named];
      for (const guest of guests) if (guest !== named && guest.rsvp === "awaiting") guest.rsvp = "yes";
    } else if (accepting && /\bjust me\b|\bonly me\b/i.test(lower) && lead2) {
      lead2.rsvp = "yes";
      for (const guest of guests) if (guest !== lead2) guest.rsvp = "no";
      changed = guests;
    } else {
      for (const guest of guests) guest.rsvp = declining ? "no" : "yes";
      changed = guests;
    }
    convo.status = "resolved";
    const coming = guests.filter((guest) => guest.rsvp === "yes").map((guest) => firstName(guest.name));
    const notComing = guests.filter((guest) => guest.rsvp === "no").map((guest) => firstName(guest.name));
    store.coupleThread.push({
      id: uid(),
      role: "agent",
      body: `RSVP from ${household.name}: ${coming.length ? `${listNames(coming)} coming` : ""}${coming.length && notComing.length ? ", " : ""}${notComing.length ? `${listNames(notComing)} can't make it` : ""}.`,
      createdAt: now.toISOString(),
    });
    void changed;
    if (!coming.length) {
      return finish(`${hello}Thank you for letting me know. I'm sorry you can't make it — I'll tell ${event.hosts.join(" and ")}.`);
    }
    convo.awaiting = "dietary";
    const start = firstStart(store, household);
    return finish(
      `${hello}Wonderful — I've got ${listNames(coming)} down as coming${notComing.length ? `, and ${listNames(notComing)} as not` : ""}. ${start ? `Your day starts with the ${start.label.toLowerCase()} at ${clock(start.time)} on ${longDate(event.date)}.` : ""} Any dietary or access needs I should pass on? Only the couple and the caterer will see them.`,
    );
  }

  if (DIETARY.test(lower) || ACCESS.test(lower)) {
    const named = mentionedGuest(store, household.id, text) ?? lead;
    if (named) {
      const note = text
        .replace(new RegExp(`^${firstName(named.name)}\\s+(is|has|needs|can't eat|cannot eat|doesn't eat)\\s+`, "i"), (_m, verb: string) => (/is|has/i.test(verb) ? "" : `${verb} `))
        .replace(/^(i'm|i am|we're|we are)\s+/i, "")
        .replace(/[.!]$/, "")
        .slice(0, 160);
      const tidy = note.charAt(0).toUpperCase() + note.slice(1);
      if (DIETARY.test(lower)) named.dietary = tidy;
      if (ACCESS.test(lower)) named.access = tidy;
    }
    convo.awaiting = undefined;
    return finish(
      `${hello}Thanks — I've noted that for ${named ? firstName(named.name) : "you"}. Only ${event.hosts.join(" and ")} and the caterer will see it.${ACCESS.test(lower) ? ` I've also flagged it so the venue can plan for it.` : ""}`,
    );
  }

  if (/my rsvp|did i (rsvp|reply)|am i (down|on the list)|what did (i|we) say|my invitation|what am i invited|invited to/i.test(lower)) {
    const status = guests.map((guest) => `${firstName(guest.name)}: ${guest.rsvp === "yes" ? "coming" : guest.rsvp === "no" ? "not coming" : "not replied yet"}`).join(", ");
    return finish(`${hello}Your invitation covers ${household.places === 1 ? "one place" : `${household.places} places`} for ${listNames(household.parts.map((part) => PART_LABEL[part]))}. ${status}.`);
  }

  if (/when do i need to|rsvp by|deadline|reply by/i.test(lower)) {
    return finish(`${hello}Please reply by ${longDate(event.rsvpBy)}. You can just tell me here — "we'll be there" or "sadly we can't".`);
  }

  if (/park|car\b|drive|driving/i.test(lower)) return finish(`${hello}${event.parking}`);
  if (/hotel|stay|accommodation|room|sleep|overnight/i.test(lower)) return finish(`${hello}${event.accommodation}`);
  if (/taxi|train|bus|station|transport|get there|getting there|uber|coach|lift/i.test(lower)) return finish(`${hello}${event.transport}`);
  if (/wear|dress code|dress|outfit|suit|black tie|attire/i.test(lower)) return finish(`${hello}${event.dressCode}`);
  if (/gift|present|registry|list/i.test(lower)) return finish(`${hello}${event.gifts}`);
  if (/kids|children|child|baby|daughter|son\b/i.test(lower)) return finish(`${hello}${event.children}`);
  if (/where|address|venue|location|postcode|directions/i.test(lower)) {
    return finish(`${hello}It's at ${event.venue}, ${event.address}. ${event.parking}`);
  }
  if (/when|what time|start|schedule|timings|running order|order of the day/i.test(lower)) {
    const start = firstStart(store, household);
    return finish(
      `${hello}${longDate(event.date)}. For you: ${scheduleLine(store, household)}.${start ? ` Aim to arrive 30 minutes before ${clock(start.time)}.` : ""}`,
    );
  }
  if (/photo|picture|gallery|pics|photographer/i.test(lower)) {
    return finish(`${hello}Photos will come through Ancular after the day. I'll send you a private link — you take one selfie and see the photos you're in.`);
  }
  if (/^(hi|hello|hey|hiya|good (morning|afternoon|evening))\b/i.test(lower)) {
    const awaiting = guests.some((guest) => guest.rsvp === "awaiting");
    return finish(
      `${hello}${awaiting ? `Can you make it on ${longDate(event.date)}? Just say yes or no — or ask me anything about the day.` : "What can I help with? Timings, parking, where to stay, what to wear — ask away."}`,
    );
  }
  if (/thank|cheers|lovely|perfect|great/i.test(lower)) return finish("You're welcome. See you on the day.");

  return ask("Question I couldn't answer", `${hello}I don't want to guess on that one, so I've asked ${event.hosts.join(" and ")}. They'll reply here.`);
}

// ---------------------------------------------------------------- the couple's side

function audienceFor(store: WeddingStore, text: string): { label: string; ids: string[] } | null {
  const lower = text.toLowerCase();
  if (/hasn't|haven't|not (yet )?(rsvp|replied|responded)|who hasn|outstanding|awaiting/i.test(lower)) {
    const ids = counts(store).awaitingHouseholds.map((item) => item.id);
    return { label: "households who haven't replied", ids };
  }
  if (/bridal party|bridesmaids|groomsmen|wedding party/i.test(lower)) {
    const ids = store.households.filter((item) => item.tags.includes("bridal party")).map((item) => item.id);
    return { label: "the bridal party", ids };
  }
  if (/evening guests|evening only/i.test(lower)) {
    const ids = store.households.filter((item) => item.parts.length === 1 && item.parts[0] === "evening").map((item) => item.id);
    return { label: "evening guests", ids };
  }
  if (/everyone|all (the )?guests|all of them|guests/i.test(lower)) {
    const ids = store.households
      .filter((item) => householdGuests(store, item.id).some((guest) => guest.rsvp !== "no"))
      .map((item) => item.id);
    return { label: "everyone who's coming or hasn't replied", ids };
  }
  return null;
}

function guestCount(store: WeddingStore, ids: string[]) {
  return store.guests.filter((guest) => ids.includes(guest.householdId)).length;
}

function sendBroadcast(store: WeddingStore, now: Date) {
  const pending = store.pending;
  if (!pending) return "";
  if (pending.kind === "supplier") return saveSupplierNote(store, now);
  store.pending = null;
  if (pending.kind === "broadcast" && pending.scheduleShift) {
    const first = store.event.schedule
      .filter((item) => item.part === pending.scheduleShift!.part)
      .sort((a, b) => a.time.localeCompare(b.time))[0];
    if (first) first.time = shiftClock(first.time, pending.scheduleShift.minutes);
  }
  let reached = 0;
  let notReached = 0;
  for (const id of pending.householdIds) {
    const household = store.households.find((item) => item.id === id);
    if (!household) continue;
    const optedOut = householdGuests(store, id).every((guest) => guest.remindersOff);
    if (optedOut && /remind/i.test(pending.audience + pending.body)) continue;
    const result = sendTo(store, id, pending.body, now);
    if (result === "sent") reached += 1;
    else notReached += 1;
  }
  store.announcements.unshift({
    id: uid(),
    body: pending.body,
    audience: pending.audience,
    householdIds: pending.householdIds,
    status: "sent",
    createdAt: now.toISOString(),
    reached,
    notReached,
  });
  const parts: string[] = [];
  if (pending.kind === "broadcast" && pending.scheduleShift) parts.push("I've updated the timings.");
  if (reached) parts.push(`Sent to ${reached} ${reached === 1 ? "household" : "households"} on the test line.`);
  if (notReached) {
    parts.push(
      `${notReached} ${notReached === 1 ? "is a sample WhatsApp contact" : "are sample WhatsApp contacts"}. WhatsApp isn't connected, so ${notReached === 1 ? "it" : "they"} didn't get it.`,
    );
  }
  if (!reached && !notReached) parts.push("Nobody to send it to.");
  return parts.join(" ");
}

export function handleCouple(store: WeddingStore, text: string, now: Date): string {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const event = store.event;

  if (store.pending) {
    if (/^(yes|yep|yeah|send it|go ahead|do it|please do|ok send|looks good|perfect,? send)/i.test(trimmed)) return sendBroadcast(store, now);
    if (/^(no|nope|don't|do not|cancel|leave it|not yet|hold off)/i.test(trimmed)) {
      store.pending = null;
      return "OK, I haven't sent anything.";
    }
    store.pending = null;
  }

  if (/^(thanks|thank you|cheers|lovely|perfect|brilliant|great)\b[.! ]*$/i.test(trimmed)) return "Any time.";
  if (/^(pause|stop answering)\b/i.test(lower)) {
    store.paused = true;
    return "I've paused myself. Guest messages will wait for you here. Say resume when you want me back.";
  }
  if (/^(resume|unpause|start again)\b/i.test(lower)) {
    store.paused = false;
    return "I'm answering guests again.";
  }

  // Approving or declining an extra guest.
  const request = store.conversations.find((item) => {
    if (!item.request || item.status !== "needs_attention") return false;
    const household = store.households.find((h) => h.id === item.householdId);
    const names = household ? householdGuests(store, household.id).map((guest) => firstName(guest.name).toLowerCase()) : [];
    return names.some((name) => lower.includes(name)) || !store.conversations.some((other) => other !== item && other.request && other.status === "needs_attention");
  });
  if (request?.request && /\b(no|sorry|can't|cannot|afraid not|decline)\b/i.test(lower) && /(bring|come|add|daughter|son|partner|guest|her|him|them)/i.test(lower)) {
    return declineExtraGuest(store, request.id, now);
  }
  if (request?.request && /\b(yes|fine|ok|okay|sure|of course|approve|allow|add)\b/i.test(lower) && /(bring|come|add|can|approve|allow|plus|daughter|son|partner|guest|her|him|them)/i.test(lower)) {
    return approveExtraGuest(store, request.id, now);
  }

  if (/how are we doing|update|briefing|anything i should know|catch me up|where are we|status|numbers/i.test(lower) && !/send|share|caterer|supplier|tell|let .* know/i.test(lower)) {
    return briefingText(store, now);
  }

  if (/who (hasn't|has not|haven't|have not)|still waiting|not (yet )?(replied|rsvp)|outstanding rsvp|awaiting/i.test(lower) && !/remind|chase|nudge|message|send/i.test(lower)) {
    const waiting = counts(store).awaitingHouseholds;
    if (!waiting.length) return "Everyone has replied.";
    return `${waiting.length} ${waiting.length === 1 ? "household hasn't" : "households haven't"} replied (${guestCount(store, waiting.map((item) => item.id))} guests):\n${waiting.map((item) => `${item.name}`).join("\n")}`;
  }

  if (/dietary|allerg|vegetarian|vegan|access needs|wheelchair/i.test(lower) && !/remind|send/i.test(lower)) {
    const noted = store.guests.filter((guest) => guest.rsvp !== "no" && (guest.dietary || guest.access));
    if (!noted.length) return "No dietary or access needs recorded yet.";
    return `${noted.length} ${noted.length === 1 ? "guest has" : "guests have"} told me something:\n${noted
      .map((guest) => `${guest.name} — ${[guest.dietary, guest.access].filter(Boolean).join("; ")}`)
      .join("\n")}\n\nI'll keep this to you two and the caterer.`;
  }

  if (/how much (do we|we) (still )?owe|outstanding payments|what do we owe|suppliers? (payments|owe)|vendor payments/i.test(lower)) {
    const owing = store.suppliers.filter((item) => item.totalPence > item.paidPence);
    if (!owing.length) return "Everyone's paid, going by what you've recorded.";
    const total = owing.reduce((sum, item) => sum + item.totalPence - item.paidPence, 0);
    return `${formatMoney(total)} still to pay, going by the payments you've recorded:\n${owing
      .map((item) => `${item.name} (${item.role}) — ${formatMoney(item.totalPence - item.paidPence)}, next due ${shortDate(item.nextDue)}`)
      .join("\n")}\n\nI don't see your bank, so tell me when something's paid.`;
  }

  const paidMatch = lower.match(/(?:we've|we have|i've|i have)?\s*paid (?:the )?(.+?)(?: £\s*(\d+(?:\.\d{1,2})?))?$/);
  if (paidMatch && /paid/.test(lower)) {
    const supplier = store.suppliers.find((item) => lower.includes(item.name.toLowerCase()) || lower.includes(item.role.toLowerCase()));
    if (supplier) {
      const amount = paidMatch[2] ? Math.round(Number(paidMatch[2]) * 100) : supplier.totalPence - supplier.paidPence;
      supplier.paidPence = Math.min(supplier.totalPence, supplier.paidPence + amount);
      return `Noted: ${formatMoney(amount)} paid to ${supplier.name}. ${supplier.paidPence >= supplier.totalPence ? "They're paid in full." : `${formatMoney(supplier.totalPence - supplier.paidPence)} left.`}`;
    }
  }

  // Timing changes: "the reception starts 30 minutes later".
  const shift = lower.match(/(\d+)\s*(min|mins|minutes|hour|hours)\s*(later|earlier)/);
  if (shift && /(start|begin|move|push|bring|now|later|earlier)/.test(lower)) {
    const part: Part = /ceremony|service/.test(lower) ? "ceremony" : /breakfast|dinner|meal/.test(lower) ? "breakfast" : "evening";
    const minutes = Number(shift[1]) * (/hour/.test(shift[2]) ? 60 : 1) * (shift[3] === "earlier" ? -1 : 1);
    const items = event.schedule.filter((item) => item.part === part);
    if (!items.length) return "I can't find that part of the day in the timings.";
    const ids = store.households
      .filter((item) => item.parts.includes(part) && householdGuests(store, item.id).some((guest) => guest.rsvp !== "no"))
      .map((item) => item.id);
    const first = items.sort((a, b) => a.time.localeCompare(b.time))[0];
    const body = `A quick update from ${event.hosts.join(" and ")}: ${PART_LABEL[part]} now starts at ${clock(shiftClock(first.time, minutes))}, not ${clock(first.time)}. Everything else stays the same.`;
    store.pending = { kind: "broadcast", body, audience: `guests invited to ${PART_LABEL[part]}`, householdIds: ids, scheduleShift: { part, minutes } };
    return `I'll move ${PART_LABEL[part]} to ${clock(shiftClock(first.time, minutes))} and send this to ${ids.length} households (${guestCount(store, ids)} guests):\n\n"${body}"\n\nShall I send it?`;
  }

  if (/numbers|head ?count|final count|dietary list/i.test(lower) && /caterer|ember|send|tell|share/i.test(lower)) {
    const caterer = store.suppliers.find((item) => item.role === "caterer");
    if (!caterer) return "I can't find a caterer in your suppliers.";
    const c = counts(store);
    const evening = store.guests.filter((guest) => {
      const household = store.households.find((h) => h.id === guest.householdId);
      return guest.rsvp === "yes" && household && household.parts.length === 1 && household.parts[0] === "evening";
    }).length;
    const needs = store.guests.filter((guest) => guest.rsvp === "yes" && guest.dietary).map((guest) => `${guest.name}: ${guest.dietary}`);
    const body = `Hi ${caterer.contact}, numbers for ${event.couple}'s wedding on ${longDate(event.date)}: ${c.yes - evening} for the wedding breakfast and ${c.yes} in the evening${c.awaiting ? ` (${c.awaiting} still to reply — I'll update you)` : ""}.${needs.length ? `\n\nDietary needs:\n${needs.join("\n")}` : ""}\n\nThanks, Albie for ${event.hosts.join(" & ")}`;
    const deadline = store.deadlines.find((item) => item.kind === "numbers");
    store.pending = { kind: "supplier", supplierIds: [caterer.id], body, deadlineId: deadline?.id };
    return `Here's what I'd send ${caterer.name}:\n\n"${body}"\n\nShall I send it?`;
  }

  if (/run ?sheet|running order|timings|schedule/i.test(lower) && /supplier|vendor|photographer|everyone|all of them|send|share/i.test(lower)) {
    const list = store.suppliers;
    const lines = [...event.schedule].sort((a, b) => a.time.localeCompare(b.time)).map((item) => `${clock(item.time)} ${item.label}, ${item.place}`);
    const body = `Hi all, here's the running order for ${event.couple}'s wedding on ${longDate(event.date)} at ${event.venue}:\n${lines.join("\n")}\n\nOn-the-day contact: ${event.contact}. Thanks, Albie for ${event.hosts.join(" & ")}`;
    const deadline = store.deadlines.find((item) => item.kind === "runsheet");
    store.pending = { kind: "supplier", supplierIds: list.map((item) => item.id), body, deadlineId: deadline?.id };
    return `Here's the run sheet for all ${list.length} suppliers (${list.map((item) => item.name).join(", ")}):\n\n"${body}"\n\nShall I send it?`;
  }

  if (/remind|chase|nudge|message|tell|let .* know|send|announce/i.test(lower)) {
    if (/thank/i.test(lower)) {
      if (!event.after) {
        return `The wedding's on ${longDate(event.date)}, so I'll hold the thank-you until after the day. When it's time, I'll draft one with your Ancular gallery link for you to approve.`;
      }
      const ids = store.households
        .filter((item) => householdGuests(store, item.id).some((guest) => guest.rsvp === "yes"))
        .map((item) => item.id);
      const body = `Thank you so much for celebrating with us. The photos are ready on Ancular — open this private link, take one selfie, and you'll see every photo you're in: ${event.galleryLink}\n\nWith love, ${event.hosts.join(" and ")}`;
      store.pending = { kind: "broadcast", body, audience: "everyone who came", householdIds: ids };
      return `Here's the thank-you for ${ids.length} households (${guestCount(store, ids)} guests):\n\n"${body}"\n\nShall I send it?`;
    }
    const audience = audienceFor(store, lower);
    if (!audience) return "Who should I send it to — everyone, the bridal party, or people who haven't replied?";
    if (!audience.ids.length) return `There's nobody in ${audience.label} right now.`;
    let body: string;
    if (/remind|chase|nudge/i.test(lower) && /rsvp|replied|reply|respond|hasn't|haven't/i.test(lower)) {
      body = `Hi! A gentle reminder from ${event.hosts.join(" and ")}: could you let us know if you can make it on ${longDate(event.date)}? Please reply by ${longDate(event.rsvpBy)} — just say yes or no here.`;
    } else {
      const said = trimmed.match(/(?:that|saying|:)\s*(.+)$/i)?.[1] ?? trimmed.replace(/^(please )?(tell|let|message|send|remind)\s+(the )?(bridal party|everyone|all (the )?guests|guests)\s*(know)?\s*/i, "");
      const clean = said.replace(/^(we're|we are)/i, "we're").replace(/\.$/, "");
      body = `A message from ${event.hosts.join(" and ")}: ${clean.charAt(0).toUpperCase()}${clean.slice(1)}.`;
    }
    store.pending = { kind: "broadcast", body, audience: audience.label, householdIds: audience.ids };
    return `Here's what I'd send to ${audience.label} — ${audience.ids.length} ${audience.ids.length === 1 ? "household" : "households"}, ${guestCount(store, audience.ids)} guests:\n\n"${body}"\n\nShall I send it?`;
  }

  if (/change|move|set/i.test(lower) && /rsvp|deadline/i.test(lower)) {
    const when = parseWhen(trimmed, now).date;
    if (!when) return "What should the new RSVP date be?";
    event.rsvpBy = when;
    return `RSVPs are now due by ${longDate(when)}. I'll use that date in reminders.`;
  }

  if (/^(hi|hello|hey|morning|evening|afternoon)\b/i.test(lower)) return briefingText(store, now);

  return `I can look after RSVPs, guest questions and messages. Try "How are we doing?", "Remind everyone who hasn't RSVP'd" or "Let everyone know the reception starts 30 minutes later".`;
}

function saveSupplierNote(store: WeddingStore, now: Date) {
  const pending = store.pending;
  if (!pending || pending.kind !== "supplier") return "";
  store.pending = null;
  store.supplierNotes.unshift({ id: uid(), supplierIds: pending.supplierIds, body: pending.body, createdAt: now.toISOString() });
  const deadline = store.deadlines.find((item) => item.id === pending.deadlineId);
  if (deadline) deadline.drafted = now.toISOString();
  const names = pending.supplierIds.map((id) => store.suppliers.find((item) => item.id === id)?.name).filter(Boolean);
  return `Saved for ${names.join(", ")}. Email isn't connected in this demo, so it hasn't gone — copy it from The plan to send. I've ticked it off for now.`;
}

export type PlanRow = {
  id: string;
  label: string;
  due: string;
  owner: string;
  state: "done" | "doing" | "todo" | "ready";
  detail: string;
};

/** The work between now and the day, and who's doing each piece. */
export function planFor(store: WeddingStore, now: Date): PlanRow[] {
  const c = counts(store);
  const event = store.event;
  const rows: PlanRow[] = [];
  const replied = c.total - c.awaiting;
  rows.push({
    id: "rsvps",
    label: "Collect RSVPs",
    due: event.rsvpBy,
    owner: "Albie",
    state: c.awaiting ? "doing" : "done",
    detail: c.awaiting ? `${replied} of ${c.total} replied. Albie answers guests and records replies.` : "Everyone has replied.",
  });
  for (const item of store.deadlines) {
    const ready = Boolean(item.drafted);
    rows.push({
      id: item.id,
      label: item.label,
      due: item.due,
      owner: item.owner === "albie" ? "Albie" : "You",
      state: item.done ? "done" : ready ? "ready" : "todo",
      detail: ready
        ? "Drafted by Albie. Email isn't connected, so copy it to send."
        : item.kind === "numbers"
          ? "Albie drafts it from the RSVPs and dietary notes."
          : item.kind === "runsheet"
            ? "Albie sends the running order to every supplier."
            : "Yours to do. Albie can remind you.",
    });
  }
  const owing = store.suppliers.filter((item) => item.paidPence < item.totalPence).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  if (owing.length) {
    const left = owing.reduce((sum, item) => sum + item.totalPence - item.paidPence, 0);
    rows.push({
      id: "payments",
      label: "Supplier payments",
      due: owing[0].nextDue,
      owner: "You",
      state: "todo",
      detail: `${formatMoney(left)} left across ${owing.length}. Next: ${owing[0].name}, ${formatMoney(owing[0].totalPence - owing[0].paidPence)}.`,
    });
  } else {
    rows.push({ id: "payments", label: "Supplier payments", due: store.event.date, owner: "You", state: "done", detail: "Everyone's paid, from what you've recorded." });
  }
  rows.push({
    id: "thanks",
    label: "Thank-yous and photos",
    due: addLondonDays(event.date, 1),
    owner: "Albie",
    state: store.announcements.some((item) => /thank/i.test(item.body)) ? "done" : event.after ? "doing" : "todo",
    detail: "Albie thanks everyone who came and sends their Ancular photo link.",
  });
  void now;
  return rows.sort((a, b) => a.due.localeCompare(b.due));
}

/** The couple says yes to someone bringing an extra guest. */
export function approveExtraGuest(store: WeddingStore, conversationId: string, now: Date) {
  const convo = store.conversations.find((item) => item.id === conversationId);
  const household = store.households.find((item) => item.id === convo?.householdId);
  if (!convo?.request || !household) return "That request has already been dealt with.";
  household.places += 1;
  const ask = convo.request;
  convo.request = undefined;
  convo.status = "open";
  convo.attentionReason = "";
  convo.awaiting = "extra_name";
  const told = sendTo(
    store,
    household.id,
    `Good news — ${store.event.hosts.join(" and ")} are happy for you to bring ${ask.name === "a guest" ? "a guest" : `your ${ask.name}`}. What's their name, so I can add them?`,
    now,
  );
  return `Done — ${household.name} now has ${household.places} places. ${told === "sent" ? "I've told them and asked for the name." : "They're a sample WhatsApp contact, so the message didn't reach them."}`;
}

/** The couple says no, kindly. */
export function declineExtraGuest(store: WeddingStore, conversationId: string, now: Date) {
  const convo = store.conversations.find((item) => item.id === conversationId);
  const household = store.households.find((item) => item.id === convo?.householdId);
  if (!convo?.request || !household) return "That request has already been dealt with.";
  convo.request = undefined;
  convo.status = "resolved";
  convo.attentionReason = "";
  const told = sendTo(
    store,
    household.id,
    `I've checked with ${store.event.hosts.join(" and ")}. They're so sorry, but they can't add anyone else — numbers at the venue are tight. They hope you understand.`,
    now,
  );
  return `I've let ${household.name} know, kindly.${told === "sent" ? "" : " They're a sample WhatsApp contact, so the message didn't reach them."}`;
}

/** The two-line version, for the top of the host's chat. */
export function briefingShort(store: WeddingStore, now: Date) {
  const c = counts(store);
  const event = store.event;
  const needs = store.conversations.filter((item) => item.status === "needs_attention").length;
  if (event.after) {
    return `${c.yes} guests came. ${needs ? `${needs} ${needs === 1 ? "thing needs" : "things need"} you. ` : ""}Say “send the thank-yous” and I’ll draft one with your Ancular photo link.`;
  }
  const days = daysUntil(event.date, now);
  const next = store.deadlines.filter((item) => !item.done).sort((a, b) => a.due.localeCompare(b.due))[0];
  const bits = [`${days > 0 ? `${days} days to go` : "It’s today"}. ${c.yes} coming, ${c.awaiting} still to reply.`];
  if (needs) bits.push(`${needs} ${needs === 1 ? "thing needs" : "things need"} you.`);
  if (next) bits.push(`${next.label} by ${shortDate(next.due)}.`);
  return bits.join(" ");
}

export function briefingText(store: WeddingStore, now: Date) {
  const c = counts(store);
  const event = store.event;
  const lines: string[] = [];
  if (event.after) {
    lines.push(`The day's been and gone — ${c.yes} guests came.`);
  } else {
    const days = daysUntil(event.date, now);
    lines.push(`${days > 0 ? `${days} days to go.` : days === 0 ? "It's today!" : "The day has passed."}`);
  }
  lines.push(`${c.yes} confirmed, ${c.awaiting} still to reply, ${c.no} can't come.`);
  if (c.dietary) lines.push(`${c.dietary} dietary or access notes recorded.`);
  const attention = store.conversations.filter((item) => item.status === "needs_attention");
  if (attention.length) {
    lines.push(
      `${attention.length} ${attention.length === 1 ? "guest needs" : "guests need"} you: ${attention
        .map((item) => `${store.households.find((household) => household.id === item.householdId)?.name} (${item.attentionReason.charAt(0).toLowerCase()}${item.attentionReason.slice(1)})`)
        .join(", ")}.`,
    );
  }
  const next = store.deadlines.filter((item) => !item.done).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (next && !event.after) lines.push(`Next deadline: ${next.label}, ${shortDate(next.due)}.`);
  const reminded = store.announcements.find((item) => /haven't replied/.test(item.audience));
  const recently = reminded && now.getTime() - new Date(reminded.createdAt).getTime() < 3 * 86_400_000;
  if (c.awaitingHouseholds.length && !event.after) {
    lines.push(
      recently
        ? `I reminded the households who hadn't replied ${now.getTime() - new Date(reminded!.createdAt).getTime() < 86_400_000 ? "today" : "recently"}.`
        : `Want me to remind the ${c.awaitingHouseholds.length} households who haven't replied?`,
    );
  }
  if (event.after) lines.push("Say \"send the thank-yous\" and I'll draft one with your Ancular gallery link.");
  return lines.join(" ");
}

// ---------------------------------------------------------------- sample wedding

export function createWedding(now: Date): WeddingStore {
  const today = londonParts(now).isoDate;
  const date = "2027-07-17";
  const rsvpBy = date > addLondonDays(today, 60) ? "2027-05-01" : addLondonDays(today, 14);
  const minutes = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  const households: Household[] = [];
  const guests: Guest[] = [];
  const add = (name: string, people: [string, Guest["rsvp"], string?][], parts: Part[] = ["ceremony", "breakfast", "evening"], tags: string[] = [], places?: number) => {
    const id = uid();
    households.push({ id, name, places: places ?? people.length, parts, code: name.replace(/[^A-Za-z]/g, "").slice(0, 6).toUpperCase(), tags });
    for (const [person, rsvp, dietary] of people) {
      guests.push({ id: uid(), householdId: id, name: person, rsvp, dietary: dietary ?? "", access: "", remindersOff: false });
    }
    return id;
  };

  const sarah = add("Sarah & Mike Okafor", [["Sarah Okafor", "yes"], ["Mike Okafor", "yes", "Vegetarian"]]);
  add("Grace Mensah", [["Grace Mensah", "yes", "Gluten-free (coeliac)"]], ["ceremony", "breakfast", "evening"], ["bridal party"]);
  add("Chloe & Ben Hart", [["Chloe Hart", "yes"], ["Ben Hart", "yes"]], ["ceremony", "breakfast", "evening"], ["bridal party"]);
  add("Femi Adebayo", [["Femi Adebayo", "yes"]], ["ceremony", "breakfast", "evening"], ["bridal party"]);
  add("The Whitfields", [["Anne Whitfield", "yes"], ["Robert Whitfield", "yes"], ["Lily Whitfield", "yes"]]);
  add("Priya & Dev Shah", [["Priya Shah", "awaiting"], ["Dev Shah", "awaiting"]]);
  add("Jonah Price", [["Jonah Price", "awaiting"]], ["evening"]);
  add("Tunde & Ife Bello", [["Tunde Bello", "awaiting"], ["Ife Bello", "awaiting"]]);
  add("Hannah Clarke", [["Hannah Clarke", "no"]]);
  add("Uncle Kola & Aunty Bisi", [["Kola Adeyemi", "yes", "No pork"], ["Bisi Adeyemi", "yes"]]);
  add("Marcus & Jo Reid", [["Marcus Reid", "awaiting"], ["Jo Reid", "awaiting"]], ["evening"]);
  add("Ella Brooks", [["Ella Brooks", "yes", "Vegan"]], ["ceremony", "breakfast", "evening"], [], 2);
  add("The Nwosus", [["Chidi Nwosu", "yes"], ["Ada Nwosu", "yes"], ["Obi Nwosu", "awaiting"]]);
  add("Tom's team at work", [["Sam Lee", "awaiting"], ["Rita Gomez", "yes"], ["Ollie Dunn", "awaiting"]], ["evening"]);

  const store: WeddingStore = {
    version: 1,
    event: {
      couple: "Ada & Tom",
      hosts: ["Ada", "Tom"],
      date,
      venue: "Woburn Sculpture Gardens",
      address: "Park Street, Woburn, Milton Keynes MK17 9PQ",
      rsvpBy,
      dressCode: "Dress code is summer formal — suits and dresses, no need for black tie. The ceremony is on the lawn, so heels that like grass are a good idea.",
      parking: "There's free parking at the venue. Follow the signs for the North Car Park and it's a two-minute walk.",
      accommodation:
        "The couple have a room block at The Bedford Arms in Woburn (5 minutes away). Mention Ada & Tom's wedding when you book for the group rate, before 1 June 2027.",
      transport:
        "The nearest station is Milton Keynes Central, about 20 minutes by taxi. A coach leaves the venue for The Bedford Arms at 11:30pm and 12:30am.",
      children: "Ada and Tom love your little ones, but the day is adults only, apart from children in the wedding party.",
      gifts: "Your company is the gift. If you'd like to give something, there's a honeymoon fund — I can send you the link.",
      contact: "Ada (07700 900 812)",
      galleryLink: "https://ancular.com/e/ADATOM27",
      after: false,
      schedule: [
        { id: uid(), part: "ceremony", label: "Ceremony", time: "13:00", place: "on the lawn" },
        { id: uid(), part: "breakfast", label: "Drinks and canapés", time: "14:00", place: "the Orangery" },
        { id: uid(), part: "breakfast", label: "Wedding breakfast", time: "16:00", place: "the Long Hall" },
        { id: uid(), part: "evening", label: "Evening reception", time: "19:30", place: "the Long Hall" },
        { id: uid(), part: "evening", label: "Carriages", time: "23:30", place: "front of house" },
      ],
    },
    households,
    guests,
    conversations: [],
    messages: [],
    coupleThread: [],
    announcements: [],
    suppliers: [
      { id: uid(), name: "Northlight Photography", role: "photographer", contact: "Ellie", totalPence: 280000, paidPence: 50000, nextDue: "2027-06-17" },
      { id: uid(), name: "Ember & Oak", role: "caterer", contact: "Sam", totalPence: 940000, paidPence: 300000, nextDue: "2027-05-17" },
      { id: uid(), name: "Woburn Sculpture Gardens", role: "venue", contact: "Hannah", totalPence: 1200000, paidPence: 1200000, nextDue: date },
      { id: uid(), name: "Petal House", role: "florist", contact: "Mei", totalPence: 165000, paidPence: 40000, nextDue: "2027-06-01" },
    ],
    deadlines: [
      { id: uid(), label: "Final numbers to Ember & Oak", due: "2027-06-17", done: false, owner: "albie", kind: "numbers" },
      { id: uid(), label: "Table plan to the venue", due: "2027-07-03", done: false, owner: "you", kind: "tableplan" },
      { id: uid(), label: "Run sheet to every supplier", due: "2027-07-10", done: false, owner: "albie", kind: "runsheet" },
    ],
    supplierNotes: [],
    planner: { name: "Grace Adeyemi", business: "Linen & Lace Planning" },
    pending: null,
    paused: false,
    log: [],
  };

  // Sample history so the workspace isn't empty. These chats are "WhatsApp" — not connected.
  const sample = (householdId: string, lines: [ConciergeMessage["role"], string, number][], status: ConciergeConversation["status"], reason = "", request?: ConciergeConversation["request"]) => {
    const id = uid();
    store.conversations.push({ id, householdId, channel: "whatsapp", ownership: "agent", status, attentionReason: reason, request });
    for (const [role, body, ago] of lines) {
      store.messages.push({
        id: uid(),
        conversationId: id,
        role,
        author: role === "guest" ? householdGuests(store, householdId)[0]?.name : undefined,
        body,
        createdAt: minutes(ago),
        delivery: "sent",
      });
    }
  };
  sample(
    sarah,
    [
      ["guest", "Can I bring my daughter to the wedding?", 95],
      ["agent", "Hi Sarah, I'm Albie, Ada & Tom's wedding concierge. Ada and Tom have reserved two places for your household. Let me check with them before adding anyone. I'll come back to you here.", 94],
      ["guest", "No problem. Also, is there parking?", 60],
      ["agent", "Yes — there's free parking at the venue. Follow the signs for the North Car Park. The ceremony begins at 1pm, so aim to arrive by 12:30.", 59],
    ],
    "needs_attention",
    "Asked to bring their daughter",
    { kind: "extra_guest", name: "daughter", guestOf: "Sarah & Mike Okafor" },
  );
  const whit = households.find((item) => item.name === "The Whitfields")!.id;
  sample(
    whit,
    [
      ["guest", "We'd love to come, all three of us!", 2900],
      ["agent", "Wonderful — I've got Anne, Robert and Lily down as coming. Any dietary or access needs I should pass on?", 2899],
      ["guest", "Robert uses a wheelchair, is it step-free?", 2890],
      ["agent", "Thanks — I've noted that for Robert and flagged it so the venue can plan for it. The lawn and the Long Hall are both step-free.", 2889],
    ],
    "resolved",
  );
  const robert = guests.find((guest) => guest.name === "Robert Whitfield");
  if (robert) robert.access = "Uses a wheelchair — needs step-free access";
  const jonah = households.find((item) => item.name === "Jonah Price")!.id;
  sample(jonah, [["guest", "Is there a vegan option at the evening do?", 300]], "needs_attention", "Question I couldn't answer");
  store.messages.push({
    id: uid(),
    conversationId: store.conversations[store.conversations.length - 1].id,
    role: "agent",
    body: "I don't want to guess on that one, so I've asked Ada and Tom. They'll reply here.",
    createdAt: minutes(299),
    delivery: "sent",
  });

  store.coupleThread.push(
    { id: uid(), role: "agent", body: "Morning! Sarah Okafor asked if she can bring her daughter — the invitation has two places. And Jonah asked about a vegan option in the evening. I haven't promised either anything.", createdAt: minutes(40) },
  );
  return store;
}

/** Used by the UI: the day, in words. */
export function weddingDay(store: WeddingStore) {
  return longDate(store.event.date);
}

export function partLabel(part: Part) {
  return PART_LABEL[part];
}

/** Sanity check used by tests: the day the event falls on, in London. */
export function eventStart(store: WeddingStore) {
  const first = [...store.event.schedule].sort((a, b) => a.time.localeCompare(b.time))[0];
  return atTime(store.event.date, first?.time ?? "12:00");
}
