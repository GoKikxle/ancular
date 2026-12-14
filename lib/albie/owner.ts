import {
  addBlock,
  alternativesFor,
  cancelBooking,
  checkAvailability,
  completeAppointment,
  createBooking,
  deliveryFor,
  formatRange,
  rescheduleBooking,
  setServicePrice,
  settlePendingBlock,
} from "./booking";
import { attentionItems } from "./briefing";
import { firstName, formatDay, formatMoney, formatPhone, formatTime, formatWhen, uid } from "./format";
import { januaryDate, matchCustomer, matchOption, matchService, parseWhen, partWindow, poundsFrom } from "./language";
import type { Appointment, Customer, Service, Slot, Staff, Store } from "./types";
import { addLondonDays, atTime, londonParts, minutesOfDay, startOfWeek } from "./time";

const LIVE = ["confirmed", "pending_confirmation", "requested", "in_progress"];

function ownerStaff(store: Store) {
  return store.staff.find((member) => member.role === "owner" && member.active) ?? store.staff[0];
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function staffName(store: Store, id: string) {
  return store.staff.find((member) => member.id === id)?.name ?? "the shop";
}

/** A member of the team named in the message, matched on first name. */
function matchStaff(store: Store, text: string): Staff | undefined {
  const lower = text.toLowerCase();
  return store.staff.find((member) => {
    if (!member.active) return false;
    const first = firstName(member.name).toLowerCase();
    return new RegExp(`\\b${first}(?:'s|’s)?\\b`).test(lower);
  });
}

function dayAppointments(store: Store, isoDate: string) {
  const start = atTime(isoDate, "00:00");
  const end = atTime(addLondonDays(isoDate, 1), "00:00");
  if (!start || !end) return [];
  return store.appointments
    .filter((item) => {
      if (!LIVE.includes(item.status)) return false;
      const when = new Date(item.start).getTime();
      return when >= start.getTime() && when < end.getTime();
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

function line(store: Store, item: Appointment) {
  const customer = store.customers.find((person) => person.id === item.customerId);
  return `${formatTime(item.start)} ${customer?.name ?? "Someone"} — ${item.serviceName.toLowerCase()} with ${staffName(store, item.staffId)}${item.pricePence ? ` (${formatMoney(item.pricePence)})` : ""}`;
}

function describeDays(store: Store, items: Appointment[], now: Date) {
  const lines: string[] = [];
  let current = "";
  for (const item of [...items].sort((a, b) => a.start.localeCompare(b.start))) {
    const day = capitalise(formatDay(item.start, now));
    if (day !== current) {
      if (lines.length) lines.push("");
      lines.push(day);
      current = day;
    }
    lines.push(line(store, item));
  }
  return lines.join("\n");
}

type Told = "sent" | "not_sent" | "team" | "none";

/** Message the customer about a change, if Albie can reach them, and say honestly whether it went. */
function tell(store: Store, customerId: string, body: string, now: Date): Told {
  const conversation = store.conversations.find((item) => item.customerId === customerId && item.channel !== "owner");
  if (!conversation) return "none";
  if (conversation.ownership === "team") return "team";
  const delivery = deliveryFor(store, conversation.id);
  store.messages.push({
    id: uid(),
    conversationId: conversation.id,
    role: "agent",
    body,
    createdAt: now.toISOString(),
    delivery,
  });
  return delivery === "sent" ? "sent" : "not_sent";
}

function toldLine(customer: Customer | undefined, told: Told) {
  const name = customer ? firstName(customer.name) : "They";
  if (told === "sent") return `I've told ${name}.`;
  if (told === "not_sent") return `${name} is a sample WhatsApp contact. WhatsApp isn't connected, so the message didn't reach them.`;
  if (told === "team") return `You're handling ${name}'s chat, so I haven't messaged them.`;
  const phone = customer?.phone ? ` on ${formatPhone(customer.phone)}` : "";
  return `${name} hasn't messaged me, so I couldn't tell them. You might want to call${phone}.`;
}

function customerOf(store: Store, id: string) {
  return store.customers.find((person) => person.id === id);
}

function offerAlternatives(store: Store, now: Date) {
  const pending = store.pending;
  if (!pending || pending.kind !== "block") return null;
  const reports: string[] = [];
  for (const id of pending.appointmentIds) {
    const appointment = store.appointments.find((item) => item.id === id);
    if (!appointment || !LIVE.includes(appointment.status)) continue;
    const customer = customerOf(store, appointment.customerId);
    const name = customer ? firstName(customer.name) : "Someone";
    const options = alternativesFor(store, appointment, pending, now);
    if (!options.length) {
      reports.push(`${name}: I can't see another free time in the next ten days.`);
      continue;
    }
    const conversation = store.conversations.find(
      (item) => item.customerId === appointment.customerId && item.channel !== "owner",
    );
    if (conversation && conversation.ownership === "agent") {
      conversation.draft = { kind: "reschedule", appointmentId: appointment.id, options };
    }
    const told = tell(
      store,
      appointment.customerId,
      `Sorry, we can't do your ${appointment.serviceName.toLowerCase()} ${formatWhen(appointment.start, now)} any more. I can move you to ${options
        .map((slot) => `${formatWhen(slot.start, now)} with ${firstName(staffName(store, slot.staffId))}`)
        .join(", or ")}. Which suits? Your booking stays put until you choose.`,
      now,
    );
    reports.push(told === "sent" ? `${name}: offered ${options.length} other times.` : `${name}: ${toldLine(customer, told)}`);
  }
  pending.offered = true;
  return `${reports.join("\n")}\n\nI'll block ${formatRange(pending.start, pending.end, now)} as soon as nobody's left in it. Say "cancel them" if you'd rather not wait.`;
}

function handlePending(store: Store, text: string, now: Date): string | null {
  const pending = store.pending;
  if (!pending) return null;
  const trimmed = text.trim();

  if (pending.kind === "book" || pending.kind === "move") {
    if (/^(book|move|reschedul|cancel|block|change|put|set|what|show|how|who|when|i'm|i am|pause|resume|draft|mark)\b/i.test(trimmed)) {
      store.pending = null;
      return null;
    }
    if (/^(no|nope|leave it|never mind|forget it)\b/i.test(trimmed)) {
      store.pending = null;
      return "OK, I've left it.";
    }
    const picked = matchOption(trimmed, pending.options);
    if (!picked) {
      store.pending = null;
      return null;
    }
    store.pending = null;
    if (pending.kind === "book") {
      const service = store.services.find((item) => item.id === pending.serviceId);
      const customer = customerOf(store, pending.customerId);
      if (!service || !customer) return "I've lost track of that booking. Ask me again.";
      return bookSlot(store, customer, service, picked, now);
    }
    return moveTo(store, pending.appointmentId, picked.start, picked.staffId, now);
  }

  if (/offer|other times|move them|rebook/i.test(trimmed)) return offerAlternatives(store, now);
  if (/^(yes|yep|yeah|do it|cancel them|cancel those|go ahead|please do)/i.test(trimmed)) {
    const reports: string[] = [];
    for (const id of pending.appointmentIds) {
      const result = cancelBooking(store, id, now);
      if (!result.ok || result.appointment.cancelledAt !== now.toISOString()) continue;
      const customer = customerOf(store, result.appointment.customerId);
      const told = tell(
        store,
        result.appointment.customerId,
        `Sorry, we've had to cancel your ${result.appointment.serviceName.toLowerCase()} ${formatWhen(result.appointment.start, now)}. Message me here and I'll find you another time.`,
        now,
      );
      reports.push(toldLine(customer, told));
    }
    const blocked = addBlock(store, {
      staffId: pending.staffId,
      start: pending.start,
      end: pending.end,
      reason: pending.reason,
    });
    store.pending = null;
    if (!blocked.ok) return "I cancelled those bookings, but I still couldn't block the time. Have a look at the diary.";
    return [
      `Done. I cancelled ${pending.appointmentIds.length === 1 ? "that appointment" : `those ${pending.appointmentIds.length} appointments`} and blocked ${formatRange(pending.start, pending.end, now)}.`,
      ...reports,
    ].join(" ");
  }
  if (/^(no|nope|leave it|don't|do not)/i.test(trimmed)) {
    store.pending = null;
    return "I haven't changed anything.";
  }
  if (!pending.offered) store.pending = null;
  return null;
}

function tryBlock(store: Store, start: Date, end: Date, staffId: string | null, reason: string, now: Date) {
  const range = formatRange(start.toISOString(), end.toISOString(), now);
  const who = staffId ? firstName(staffName(store, staffId)) : "the whole shop";
  const result = addBlock(store, { staffId, start: start.toISOString(), end: end.toISOString(), reason });
  if (result.ok) return `Blocked ${range} for ${who}. I won't offer that time to anyone.`;
  store.pending = {
    kind: "block",
    staffId,
    start: start.toISOString(),
    end: end.toISOString(),
    reason,
    appointmentIds: result.appointmentIds,
  };
  const names = result.appointmentIds
    .map((id) => store.appointments.find((item) => item.id === id))
    .filter((item): item is Appointment => Boolean(item))
    .map((item) => `${customerOf(store, item.customerId)?.name ?? "Someone"} at ${formatTime(item.start)}`);
  return `${capitalise(range)} clashes with ${names.join(" and ")}. I haven't blocked anything or touched those bookings.\n\nSay "offer them other times" and I'll message them with alternatives, then block it once they've moved. Or say "cancel them" to cancel and block it now.`;
}

function bookSlot(store: Store, customer: Customer, service: Service, slot: Slot, now: Date) {
  const result = createBooking(store, {
    customerId: customer.id,
    serviceId: service.id,
    staffId: slot.staffId,
    start: slot.start,
    source: "owner",
    now,
    bypassNotice: true,
  });
  if (!result.ok) return `${result.error} I haven't booked it.`;
  const told = tell(
    store,
    customer.id,
    `You're booked at ${store.business.name} for a ${service.name.toLowerCase()} ${formatWhen(result.appointment.start, now)} with ${firstName(staffName(store, slot.staffId))}.`,
    now,
  );
  const note = told === "none" ? "" : ` ${toldLine(customer, told)}`;
  return `Booked ${customer.name} for a ${service.name.toLowerCase()} ${formatWhen(result.appointment.start, now)} with ${staffName(store, slot.staffId)}. ${formatMoney(result.appointment.pricePence)}.${note}`;
}

function moveTo(store: Store, appointmentId: string, startIso: string, staffId: string | undefined, now: Date) {
  const result = rescheduleBooking(store, { appointmentId, start: startIso, staffId, now, bypassNotice: true });
  if (!result.ok) return result.error;
  const customer = customerOf(store, result.appointment.customerId);
  const told = tell(
    store,
    result.appointment.customerId,
    `Your appointment at ${store.business.name} is now ${formatWhen(result.appointment.start, now)} with ${firstName(staffName(store, result.appointment.staffId))}.`,
    now,
  );
  const settled = settlePendingBlock(store, now);
  return [
    `Moved ${customer?.name ?? "them"} to ${formatWhen(result.appointment.start, now)} with ${staffName(store, result.appointment.staffId)}. The old time is free.`,
    told === "none" ? "" : toldLine(customer, told),
    settled ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

function hhmmOf(iso: string) {
  const parts = londonParts(new Date(iso));
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

function takings(store: Store, text: string, now: Date) {
  const today = londonParts(now).isoDate;
  let from = startOfWeek(today);
  let to = addLondonDays(from, 7);
  let label = "This week so far";
  if (/today/i.test(text)) {
    from = today;
    to = addLondonDays(today, 1);
    label = "Today";
  } else if (/yesterday/i.test(text)) {
    from = addLondonDays(today, -1);
    to = today;
    label = "Yesterday";
  } else if (/last week/i.test(text)) {
    to = from;
    from = addLondonDays(from, -7);
    label = `Last week (${formatDay(from, now)} to ${formatDay(addLondonDays(to, -1), now)})`;
  } else if (/month/i.test(text)) {
    from = `${today.slice(0, 8)}01`;
    to = addLondonDays(today, 1);
    label = "This month so far";
  }
  const start = atTime(from, "00:00")?.getTime() ?? 0;
  const end = atTime(to, "00:00")?.getTime() ?? 0;
  const done = store.appointments.filter((item) => {
    const when = new Date(item.start).getTime();
    return item.status === "completed" && when >= start && when < end;
  });
  const total = done.reduce((sum, item) => sum + item.pricePence, 0);
  const visits = `${done.length} completed visit${done.length === 1 ? "" : "s"}`;
  return `${label}: ${formatMoney(total)} from ${visits}. That's only visits marked done here, at the price they were booked at. I don't see card or cash payments.`;
}

export function handleOwner(store: Store, text: string, now: Date): string {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  const held = handlePending(store, trimmed, now);
  if (held) return held;

  if (/^(thanks|thank you|cheers|ta|nice one|lovely|great|perfect|brilliant|ok|okay)\b[.! ]*$/i.test(trimmed) || /^(thanks|thank you|cheers)\b/i.test(trimmed)) {
    return "Any time.";
  }

  if (/^(pause|pause albie|pause yourself|pause the receptionist|stop answering)\b/i.test(lower)) {
    store.policy.paused = true;
    return "I've paused myself. Customer messages will wait for you. Say resume when you want me back.";
  }
  if (/^(resume|unpause|start again|you're back|you are back)\b/i.test(lower)) {
    store.policy.paused = false;
    return "I'm answering again.";
  }

  if (/anything i should know|what needs me|catch me up|what's waiting|what is waiting|anything new/i.test(lower)) {
    const items = attentionItems(store);
    if (!items.length) return "Nothing needs you right now.";
    return `${items.length === 1 ? "One thing needs" : `${items.length} things need`} you:\n${items.map((item) => `${item.title} — ${item.detail}`).join("\n")}\n\nI haven't promised anyone anything.`;
  }

  if (/how much (did|have) we (take|taken|make|made|earn|earned|do|done)|takings|turnover|revenue|how much money/i.test(lower)) {
    return takings(store, lower, now);
  }

  const member = matchStaff(store, trimmed);
  const asksDiary = /look like|diary|schedule|what(?:'s| is) on|who(?:'s| is) in|bookings? (?:for|this|today|tomorrow)|'s bookings|’s bookings|show me/i.test(lower);
  if (asksDiary && !/^(book|move|cancel|block)\b/i.test(lower)) {
    const today = londonParts(now).isoDate;
    const forStaff = member && !/\bmy\b|\bi\b/.test(lower) ? member : undefined;
    const filter = (items: Appointment[]) => (forStaff ? items.filter((item) => item.staffId === forStaff.id) : items);
    const who = forStaff ? `${forStaff.name}, ` : "";
    if (/week/.test(lower) || (forStaff && !parseWhen(trimmed, now).date)) {
      const items: Appointment[] = [];
      for (let i = 0; i < 7; i += 1) items.push(...filter(dayAppointments(store, addLondonDays(today, i))));
      return items.length ? `${who}next seven days:\n\n${describeDays(store, items, now)}` : `${capitalise(who)}nothing in the next seven days.`;
    }
    const date = parseWhen(trimmed, now).date ?? today;
    const label = capitalise(formatDay(date, now));
    const schedule = store.business.hours[londonParts(atTime(date, "12:00") ?? now).weekday];
    const items = filter(dayAppointments(store, date));
    if (schedule.closed || store.business.closedDates.includes(date)) {
      return `${label} the shop is closed.${items.length ? ` There are still ${items.length} bookings I haven't moved.` : ""}`;
    }
    return items.length ? `${who}${label}:\n${items.map((item) => line(store, item)).join("\n")}` : `${who}${label} is clear.`;
  }

  if (/new customers/i.test(lower)) {
    const since = now.getTime() - 7 * 86_400_000;
    const people = store.customers.filter((customer) => !customer.deleted && new Date(customer.createdAt).getTime() >= since);
    if (!people.length) return "No new customers in the last seven days.";
    return `New in the last seven days: ${people.map((customer) => customer.name).join(", ")}.`;
  }

  if (/last visit|last came|when did/i.test(lower)) {
    const hits = matchCustomer(store, trimmed);
    if (hits.length !== 1) return hits.length ? "Which person do you mean?" : "I can't see that customer in the book.";
    const visits = store.appointments
      .filter((item) => item.customerId === hits[0].id && item.status === "completed")
      .sort((a, b) => b.start.localeCompare(a.start));
    if (!visits.length) return `${hits[0].name} hasn't had a completed visit in the book yet.`;
    return `${hits[0].name} last came in ${formatWhen(visits[0].start, now)} for a ${visits[0].serviceName.toLowerCase()}.`;
  }

  const unpublished = [...store.reviews].reverse().find((item) => item.draft && !item.response);
  if ((/review/i.test(lower) && /publish|post it|send it|save it/i.test(lower)) || (unpublished && /^(publish|post|save|use) (it|that)\b/i.test(lower))) {
    if (!unpublished) return "There's no draft waiting.";
    unpublished.response = unpublished.draft;
    unpublished.respondedAt = now.toISOString();
    return `Saved that as your reply to ${unpublished.author}. Google isn't connected, so it isn't public yet. Copy it onto Google when you're ready.`;
  }

  if (/review/i.test(lower)) {
    const recent = [...store.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!recent.length) return "No reviews in the book yet.";
    if (/draft|reply|respond/i.test(lower)) {
      const named = recent.find((item) => lower.includes(firstName(item.author).toLowerCase()) && !item.response);
      const target = named ?? recent.find((item) => item.rating <= 3 && !item.response) ?? recent.find((item) => !item.response);
      if (!target) return "Every review already has a reply.";
      target.draft =
        target.rating >= 4
          ? `Thanks, ${firstName(target.author)}. Glad you came in — see you next time.`
          : `Thanks for telling us, ${firstName(target.author)}. We're sorry it wasn't right, and we'd like to put it right next time you come in.`;
      return `Here's a draft for ${target.author}'s ${target.rating}-star review. Nothing's been posted.\n\n${target.draft}\n\nSay "save it" to keep it as your reply, or edit it on the Reviews page.`;
    }
    const average = (store.reviews.reduce((sum, item) => sum + item.rating, 0) / store.reviews.length).toFixed(1);
    return `You're on ${average} from ${store.reviews.length} sample reviews. Latest: ${recent[0].author}, ${recent[0].rating} out of 5. ${recent[0].body}`;
  }

  const price = poundsFrom(trimmed);
  if (price && /increase|change|set|make|update|put|raise|drop|lower|to £|pounds/i.test(lower)) {
    const service = matchService(store, trimmed);
    if (!service) return "Which service should I change?";
    if (/from january|in january|from jan\b/i.test(lower)) {
      const when = januaryDate(now);
      store.priceChanges.push({
        id: uid(),
        serviceId: service.id,
        pricePence: price,
        effectiveAt: when.toISOString(),
        applied: false,
      });
      return `I'll put ${service.name.toLowerCase()} up to ${formatMoney(price)} from ${formatDay(when.toISOString(), now)}. Bookings already in the diary keep the price they were confirmed at.`;
    }
    const result = setServicePrice(store, service.id, price, now);
    if (!result.ok) return result.error;
    return `${service.name} is ${formatMoney(price)} for new bookings. Anyone already booked keeps ${formatMoney(result.previous)}.`;
  }

  if (/not working|i'm off|i am off|im off|day off|close early|closing early|lunch|block|shut|closed on|we're closed|we are closed/i.test(lower)) {
    const when = parseWhen(trimmed, now);
    const today = londonParts(now).isoDate;
    const date = when.date ?? today;
    const schedule = store.business.hours[londonParts(atTime(date, "12:00") ?? now).weekday];
    if (schedule.closed && !/lunch|close early|closing early/.test(lower)) {
      return `The shop is already closed ${formatDay(date, now) === "today" || formatDay(date, now) === "tomorrow" ? formatDay(date, now) : `on ${formatDay(date, now)}`}.`;
    }
    const open = !schedule.closed ? schedule.open : "09:00";
    const close = !schedule.closed ? schedule.close : "18:00";
    let start = open;
    let end = close;
    const named = member && !/\bi\b|\bi'm\b|\bim\b|\bme\b|\bmy\b/.test(lower) ? member : undefined;
    let staffId: string | null = named
      ? named.id
      : /\bi'm\b|\bi am\b|\bim\b|not working|day off|lunch|block me|\bmy\b/i.test(lower)
        ? ownerStaff(store)?.id ?? null
        : null;
    if (/afternoon/.test(lower)) start = "13:00";
    if (/morning/.test(lower)) end = "12:00";
    if (/lunch/.test(lower)) {
      start = "13:00";
      end = "14:00";
      staffId = named?.id ?? ownerStaff(store)?.id ?? null;
    }
    if (/close early|closing early/.test(lower)) {
      start = when.time ?? "16:00";
      staffId = null;
    } else if (when.time && /from|at|after/.test(lower)) start = when.time;
    const until = lower.match(/\b(?:until|till|til|to)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/);
    if (until) {
      const parsed = parseWhen(`at ${until[1]}`, now).time;
      if (parsed) end = parsed;
    }
    const startDate = atTime(date, start);
    const endDate = atTime(date, end);
    if (!startDate || !endDate || endDate <= startDate) return "I couldn't read the time to block. Try “block Friday afternoon”.";
    const who = staffId ? `${staffName(store, staffId)} unavailable` : "Shop closed";
    return tryBlock(store, startDate, endDate, staffId, who, now);
  }

  if (/^book\b|\bbook (in|someone)\b/i.test(lower)) {
    const service = matchService(store, trimmed);
    const withStaff = /\bwith\s+\w+/i.test(trimmed) ? member : undefined;
    const withoutStaff = withStaff ? trimmed.replace(new RegExp(`\\bwith\\s+${firstName(withStaff.name)}\\b`, "i"), "") : trimmed;
    const hits = matchCustomer(store, withoutStaff.replace(/book/i, ""));
    if (!service) return "What should I book, and for whom?";
    if (hits.length > 1) return `There's more than one ${firstName(hits[0].name)}. Which one — ${hits.map((item) => item.name).join(" or ")}?`;
    let customer = hits[0];
    if (!customer) {
      const nameMatch = withoutStaff.match(/book\s+(?:in\s+)?([A-Za-z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+)?)/);
      const raw = nameMatch?.[1] ?? "";
      if (!raw || /^(a|an|the|me|someone)$/i.test(raw) || matchService(store, raw)) return "Who should I book?";
      customer = {
        id: uid(),
        name: raw.replace(/\b\w/g, (letter) => letter.toUpperCase()),
        phone: "",
        createdAt: now.toISOString(),
        notes: "",
        preferredStaffId: "",
        consent: { reminders: true, reviews: true, promotional: false },
        deleted: false,
      };
      store.customers.push(customer);
    }
    const when = parseWhen(withoutStaff, now);
    const preferred = withStaff?.id;
    const dayStart = when.date ? atTime(when.date, "00:00") ?? now : now;
    const dayEnd = when.date ? atTime(addLondonDays(when.date, 1), "00:00") ?? now : new Date(now.getTime() + 8 * 86_400_000);
    if (when.date && when.time) {
      const minute = minutesOfDay(when.time);
      const exact = checkAvailability(store, {
        serviceId: service.id,
        staffId: preferred,
        from: dayStart,
        to: dayEnd,
        now,
        earliestMinute: minute,
        latestMinute: minute + service.durationMinutes,
        bypassNotice: true,
        limit: 6,
      }).filter((slot) => hhmmOf(slot.start) === when.time);
      const slot =
        exact.find((item) => item.staffId === customer.preferredStaffId) ?? exact[0];
      if (slot) return bookSlot(store, customer, service, slot, now);
      const nearby = checkAvailability(store, {
        serviceId: service.id,
        staffId: preferred,
        from: dayStart,
        to: dayEnd,
        now,
        earliestMinute: Math.max(0, minute - 90),
        bypassNotice: true,
        limit: 3,
      });
      const who = preferred ? ` with ${firstName(staffName(store, preferred))}` : "";
      if (!nearby.length) return `${capitalise(formatWhen(atTime(when.date, when.time)?.toISOString() ?? now.toISOString(), now))} isn't free for a ${service.name.toLowerCase()}${who}, and nothing near it is either. I haven't booked anything.`;
      store.pending = { kind: "book", customerId: customer.id, serviceId: service.id, options: nearby };
      return `${capitalise(formatWhen(atTime(when.date, when.time)?.toISOString() ?? now.toISOString(), now))} isn't free for a ${service.name.toLowerCase()}${who}. Nearest: ${nearby
        .map((item) => `${formatTime(item.start)} with ${firstName(staffName(store, item.staffId))}`)
        .join(", ")}. Which one?`;
    }
    const window = partWindow(when.part);
    const options = checkAvailability(store, {
      serviceId: service.id,
      staffId: preferred,
      from: dayStart,
      to: dayEnd,
      now,
      earliestMinute: when.after ? minutesOfDay(when.after) : window.earliest,
      latestMinute: window.latest,
      bypassNotice: true,
      limit: 3,
    });
    if (!options.length) {
      return when.date
        ? `I can't see a free ${service.name.toLowerCase()} ${formatDay(when.date, now) === "today" || formatDay(when.date, now) === "tomorrow" ? formatDay(when.date, now) : `on ${formatDay(when.date, now)}`}.`
        : `I can't see a free ${service.name.toLowerCase()} in the next week.`;
    }
    store.pending = { kind: "book", customerId: customer.id, serviceId: service.id, options };
    return `When should I book ${customer.name}? I can do ${options
      .map((slot) => `${formatWhen(slot.start, now)} with ${firstName(staffName(store, slot.staffId))}`)
      .join(", or ")}.`;
  }

  if (/^move\b|reschedul/i.test(lower)) {
    const hits = matchCustomer(store, trimmed);
    if (hits.length !== 1) return hits.length ? "Which person should I move?" : "Who should I move?";
    const list = store.appointments
      .filter((item) => item.customerId === hits[0].id && ["confirmed", "requested", "pending_confirmation"].includes(item.status) && new Date(item.end) > now)
      .sort((a, b) => a.start.localeCompare(b.start));
    if (!list.length) return `${hits[0].name} doesn't have an upcoming appointment.`;
    const target = list[0];
    const when = parseWhen(trimmed, now);
    const date = when.date ?? londonParts(new Date(target.start)).isoDate;
    const withStaff = /\bwith\s+\w+/i.test(trimmed) ? member : undefined;
    if (!when.time) {
      const options = checkAvailability(store, {
        serviceId: target.serviceId,
        staffId: withStaff?.id,
        from: atTime(date, "00:00") ?? now,
        to: atTime(addLondonDays(date, 1), "00:00") ?? now,
        now,
        excludeAppointmentId: target.id,
        bypassNotice: true,
        limit: 3,
      });
      if (!options.length) return `${hits[0].name} is in ${formatWhen(target.start, now)}. I can't see a free time ${formatDay(date, now)}.`;
      store.pending = { kind: "move", appointmentId: target.id, options };
      return `${hits[0].name} is in ${formatWhen(target.start, now)}. I can move them to ${options
        .map((slot) => `${formatWhen(slot.start, now)} with ${firstName(staffName(store, slot.staffId))}`)
        .join(", or ")}. Which one?`;
    }
    const start = atTime(date, when.time);
    if (!start) return "That time doesn't exist.";
    return moveTo(store, target.id, start.toISOString(), withStaff?.id, now);
  }

  if (/\bcancel\b/i.test(lower)) {
    const hits = matchCustomer(store, trimmed);
    if (hits.length !== 1) return "Whose appointment should I cancel?";
    const list = store.appointments.filter(
      (item) => item.customerId === hits[0].id && ["confirmed", "requested", "pending_confirmation"].includes(item.status) && new Date(item.end) > now,
    );
    if (list.length !== 1) return list.length ? `${hits[0].name} has ${list.length} upcoming appointments. Tell me the time.` : `${hits[0].name} has nothing upcoming.`;
    const result = cancelBooking(store, list[0].id, now);
    if (!result.ok) return result.error;
    const told = tell(store, hits[0].id, `Your ${list[0].serviceName.toLowerCase()} ${formatWhen(list[0].start, now)} has been cancelled. Message me here if you'd like another time.`, now);
    const settled = settlePendingBlock(store, now);
    return [
      `Cancelled ${hits[0].name}'s ${list[0].serviceName.toLowerCase()} ${formatWhen(list[0].start, now)}. The reminder won't go out.`,
      told === "none" ? "" : toldLine(hits[0], told),
      settled ?? "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (/mark .*(complete|done)|done with|finished with/i.test(lower)) {
    const hits = matchCustomer(store, trimmed);
    if (hits.length !== 1) return "Whose visit should I mark complete?";
    const list = store.appointments
      .filter((item) => item.customerId === hits[0].id && item.status === "confirmed" && new Date(item.start) <= now)
      .sort((a, b) => b.start.localeCompare(a.start));
    if (!list.length) return `I can't see a visit for ${hits[0].name} that's already started.`;
    const result = completeAppointment(store, list[0].id, now);
    if (!result.ok) return result.error;
    return `Marked ${hits[0].name}'s ${list[0].serviceName.toLowerCase()} as done. If they're happy to hear from us, I'll ask for a review in about two hours.`;
  }

  if (/^(hi|hello|hey|morning|afternoon|evening|good (morning|afternoon|evening))\b/i.test(lower)) {
    return "Hello. Ask me about the diary, prices, customers or reviews — or tell me what to change.";
  }

  return "I can do the diary, prices, customers and reviews. Try “What does tomorrow look like?”, “Book Ruth for a cut on Thursday” or “Change skin fades to £30”.";
}
