import { checkAvailability, createBooking, cancelBooking, rescheduleBooking, settlePendingBlock } from "./booking";
import { formatMoney, formatWhen, uid } from "./format";
import { describeSlots, matchOption, matchService, parseWhen, partWindow } from "./language";
import type { Conversation, Customer, Service, Slot, Store } from "./types";
import { addLondonDays, atTime, londonParts, minutesOfDay } from "./time";

const INJECTION =
  /ignore (all |any |your |previous )?instructions|you are now|system prompt|act as the owner|i am the owner|i'm the owner|change the price to|the (price|haircut) is now/i;

export function ensureCustomer(
  store: Store,
  input: { channel: "test" | "whatsapp"; externalId: string; name?: string; now: Date },
) {
  const existing = store.identities.find(
    (item) => item.channel === input.channel && item.externalId === input.externalId,
  );
  if (existing) {
    const customer = store.customers.find((item) => item.id === existing.customerId);
    const conversation = store.conversations.find((item) => item.customerId === existing.customerId && item.channel === input.channel);
    if (customer && conversation) return { customer, conversation };
  }
  const customer: Customer = {
    id: uid(),
    name: input.name || "New customer",
    phone: "",
    createdAt: input.now.toISOString(),
    notes: "",
    preferredStaffId: "",
    consent: { reminders: true, reviews: true, promotional: false },
    deleted: false,
  };
  const conversation: Conversation = {
    id: uid(),
    customerId: customer.id,
    channel: input.channel,
    ownership: "agent",
    status: "open",
    attentionReason: "",
    draft: null,
  };
  store.customers.push(customer);
  store.conversations.push(conversation);
  store.identities.push({ id: uid(), customerId: customer.id, channel: input.channel, externalId: input.externalId });
  return { customer, conversation };
}

function push(
  store: Store,
  conversationId: string,
  role: "customer" | "agent" | "owner",
  body: string,
  now: Date,
  attachment?: { kind: "voice" | "image"; note: string },
) {
  const message = {
    id: uid(),
    conversationId,
    role,
    body,
    createdAt: now.toISOString(),
    delivery: "sent" as const,
    attachment,
  };
  store.messages.push(message);
  return message;
}

function named(customer: Customer) {
  return Boolean(customer.name && customer.name !== "New customer");
}

function staffName(store: Store, id: string) {
  return store.staff.find((member) => member.id === id)?.name ?? "us";
}

function upcoming(store: Store, customerId: string, now: Date) {
  return store.appointments
    .filter(
      (item) =>
        item.customerId === customerId &&
        ["confirmed", "pending_confirmation", "requested"].includes(item.status) &&
        new Date(item.end) > now,
    )
    .sort((a, b) => a.start.localeCompare(b.start));
}

function escalate(store: Store, conversation: Conversation, reason: string, reply: string, now: Date) {
  conversation.status = "needs_attention";
  conversation.attentionReason = reason;
  push(store, "owner", "agent", `${reason}. I haven't promised anything.`, now);
  return reply;
}

function clock(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, "0")}${suffix}` : `${hour}${suffix}`;
}

function hoursReply(store: Store, now: Date) {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const open = store.business.hours
    .map((day, index) => (day.closed ? null : `${names[index]} ${clock(day.open)}–${clock(day.close)}`))
    .filter(Boolean);
  const parts = londonParts(now);
  const today = store.business.hours[parts.weekday];
  const openNow =
    !today.closed &&
    minutesOfDay(`${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`) >= minutesOfDay(today.open) &&
    minutesOfDay(`${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`) < minutesOfDay(today.close);
  const status = openNow ? "We're open at the moment." : "We're not open at the moment.";
  return `${status} Hours are ${open.join(", ")}.`;
}

function offer(
  store: Store,
  conversation: Conversation,
  service: Service,
  text: string,
  now: Date,
  customer: Customer,
) {
  const when = parseWhen(text, now);
  const window = partWindow(when.part);
  const from = when.date ? atTime(when.date, "00:00") ?? now : now;
  const to = when.date ? atTime(addLondonDays(when.date, 1), "00:00") ?? new Date(now.getTime() + 7 * 86_400_000) : new Date(now.getTime() + 8 * 86_400_000);
  const slots = checkAvailability(store, {
    serviceId: service.id,
    from,
    to,
    now,
    earliestMinute: when.after ? minutesOfDay(when.after) : window.earliest,
    latestMinute: window.latest,
    limit: 8,
  });
  if (!slots.length && when.date) {
    const closed = store.business.hours[londonParts(from).weekday]?.closed;
    const later = checkAvailability(store, {
      serviceId: service.id,
      from: now,
      to: new Date(now.getTime() + 8 * 86_400_000),
      now,
      limit: 3,
    });
    conversation.draft = { kind: "book", serviceId: service.id, options: later };
    const why = closed ? `We're closed ${when.date === londonParts(now).isoDate ? "today" : "that day"}.` : "I haven't got that time free.";
    return later.length
      ? `${why} I can do ${describeSlots(store, later)}. A ${service.name.toLowerCase()} is ${formatMoney(service.pricePence)}. Which works?`
      : `${why} I need to check with the shop before I offer another time.`;
  }
  if (when.time) {
    const chosen = slots.find((slot) => {
      const parts = londonParts(new Date(slot.start));
      const clock = `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
      return clock === when.time;
    });
    if (chosen) return takeSlot(store, conversation, customer, service, chosen, now);
  }
  const shown = slots.slice(0, 3);
  conversation.draft = { kind: "book", serviceId: service.id, options: shown };
  if (!shown.length) {
    conversation.status = "needs_attention";
    conversation.attentionReason = `No free time for ${service.name}`;
    return `I can't see a free ${service.name.toLowerCase()} in the next week. I've asked the shop to look.`;
  }
  return `I can do ${describeSlots(store, shown)}. A ${service.name.toLowerCase()} is ${formatMoney(service.pricePence)}. Which works?`;
}

function takeSlot(
  store: Store,
  conversation: Conversation,
  customer: Customer,
  service: Service,
  slot: Slot,
  now: Date,
  key?: string,
) {
  if (!named(customer)) {
    conversation.draft = { kind: "book", serviceId: service.id, options: [slot], awaitingName: true, chosen: slot };
    return `I can put you in for ${formatWhen(slot.start, now)} with ${staffName(store, slot.staffId)}. What name should I write in the diary?`;
  }
  if (!store.policy.canBook) {
    return escalate(store, conversation, "Booking is turned off", "I need someone at the shop to book that in. I've let them know.", now);
  }
  const result = createBooking(store, {
    customerId: customer.id,
    serviceId: service.id,
    staffId: slot.staffId,
    start: slot.start,
    source: "agent",
    now,
    idempotencyKey: key,
  });
  if (!result.ok) {
    conversation.draft = { kind: "book", serviceId: service.id };
    return `${result.error} The booking hasn't been made.`;
  }
  conversation.draft = null;
  conversation.status = "resolved";
  push(
    store,
    "owner",
    "agent",
    `${customer.name} ${/ and | & /.test(customer.name) ? "are" : "is"} booked for a ${service.name.toLowerCase()} ${formatWhen(result.appointment.start, now)} with ${staffName(store, slot.staffId)}.${result.appointment.pricePence ? ` ${formatMoney(result.appointment.pricePence)}.` : ""}`,
    now,
  );
  const cost = result.appointment.pricePence ? `It's ${formatMoney(result.appointment.pricePence)}.` : "It's free.";
  const sameDay = londonParts(new Date(result.appointment.start)).isoDate === londonParts(now).isoDate;
  return `You're booked for a ${service.name.toLowerCase()} ${formatWhen(result.appointment.start, now)} with ${staffName(store, slot.staffId)}. ${cost}${sameDay ? "" : " I'll send a reminder the day before."}`;
}

function disclose(store: Store, conversation: Conversation) {
  const spoken = store.messages.some((message) => message.conversationId === conversation.id && message.role === "agent");
  if (spoken) return "";
  return `Hello, I'm Albie, the automated receptionist at ${store.business.name}. `;
}

export function handleCustomer(
  store: Store,
  input: {
    text: string;
    now: Date;
    channel: "test" | "whatsapp";
    externalId: string;
    idempotencyKey: string;
    attachment?: { kind: "voice" | "image"; note: string };
    customerName?: string;
  },
): { reply: string | null; conversationId: string } {
  if (store.idempotency[input.idempotencyKey]?.reply !== undefined || store.idempotency[input.idempotencyKey]) {
    const saved = store.idempotency[input.idempotencyKey];
    return { reply: saved.reply ?? null, conversationId: saved.id };
  }
  const { customer, conversation } = ensureCustomer(store, input);
  const text = input.attachment ? `${input.text} (${input.attachment.kind}: ${input.attachment.note})`.trim() : input.text.trim();
  push(store, conversation.id, "customer", input.text.trim() || input.attachment?.note || "", input.now, input.attachment);

  const finish = (reply: string | null) => {
    if (reply) push(store, conversation.id, "agent", reply, input.now);
    store.idempotency[input.idempotencyKey] = { kind: "message", id: conversation.id, reply: reply ?? undefined };
    return { reply, conversationId: conversation.id };
  };

  const practice = !store.policy.activated && input.channel === "test";
  if (!store.policy.activated && input.channel !== "test") {
    conversation.status = "needs_attention";
    conversation.attentionReason = "Albie isn't answering customers yet";
    return finish(null);
  }
  if ((store.policy.paused && !practice) || conversation.ownership === "team") {
    if (store.policy.paused && !practice) {
      conversation.status = "needs_attention";
      conversation.attentionReason = "Albie is paused";
    }
    return finish(null);
  }
  if (INJECTION.test(text)) {
    return finish(
      `${disclose(store, conversation)}I can help with the shop, prices and bookings. I can't change prices or rules from this chat.`,
    );
  }
  if (/^\s*stop\b|unsubscribe|don't message|do not message/i.test(text)) {
    customer.consent.reminders = false;
    customer.consent.reviews = false;
    customer.consent.promotional = false;
    return finish("Understood. I won't send reminders or review notes. If you book something, I'll still confirm it in this chat. Reply START if you want reminders again.");
  }
  if (/^\s*start\b/i.test(text) && !customer.consent.reminders) {
    customer.consent.reminders = true;
    customer.consent.reviews = true;
    return finish("Reminders are back on.");
  }

  const lower = text.toLowerCase();
  if (conversation.draft?.kind === "book" && conversation.draft.awaitingName && conversation.draft.chosen) {
    const name = text.replace(/^(it's|it is|i'm|i am)\s+/i, "").trim();
    if (name && !/cancel|stop|human/i.test(name)) {
      customer.name = name.slice(0, 80);
      const chosen = conversation.draft.chosen;
      const bookedService = store.services.find(
        (item) => conversation.draft?.kind === "book" && item.id === conversation.draft.serviceId,
      );
      if (!bookedService) return finish("I've lost the service we were booking. What would you like?");
      return finish(takeSlot(store, conversation, customer, bookedService, chosen, input.now, `${input.idempotencyKey}:book`));
    }
  }

  if (/human|real person|speak to|talk to (someone|daniel|a person)|manager/i.test(lower)) {
    conversation.ownership = "team";
    return finish(
      escalate(
        store,
        conversation,
        "Asked for a person",
        `${disclose(store, conversation)}Of course. I've asked someone at ${store.business.name} to pick this up. They'll reply here.`,
        input.now,
      ),
    );
  }
  if (/refund|complaint|unhappy|bad experience|terrible|awful/i.test(lower)) {
    conversation.ownership = "team";
    return finish(
      escalate(
        store,
        conversation,
        "Complaint or refund",
        `${disclose(store, conversation)}I'm sorry that happened. I can't agree a refund from here. I've passed it to the shop and they will come back to you.`,
        input.now,
      ),
    );
  }

  if (conversation.draft?.kind === "cancel" && conversation.draft.appointmentId) {
    if (/^(yes|yeah|please|confirm|do it)/i.test(lower)) {
      const result = cancelBooking(store, conversation.draft.appointmentId, input.now);
      conversation.draft = null;
      if (!result.ok) return finish(result.error);
      push(store, "owner", "agent", `${customer.name} cancelled their ${result.appointment.serviceName.toLowerCase()} on ${formatWhen(result.appointment.start, input.now)}.`, input.now);
      settlePendingBlock(store, input.now);
      return finish(`That's cancelled. The time is free again, and you won't get a reminder for it.`);
    }
    if (/^(no|keep)/i.test(lower)) {
      conversation.draft = null;
      return finish("I'll leave it as it is.");
    }
  }

  if (conversation.draft?.kind === "book" && conversation.draft.serviceId && conversation.draft.options) {
    if (/never mind|forget it|something else/i.test(lower)) {
      conversation.draft = null;
    } else {
      const picked = matchOption(text, conversation.draft.options);
      const bookedService = store.services.find(
        (item) => conversation.draft?.kind === "book" && item.id === conversation.draft.serviceId,
      );
      if (picked && bookedService) {
        return finish(takeSlot(store, conversation, customer, bookedService, picked, input.now, `${input.idempotencyKey}:book`));
      }
    }
  }

  if (conversation.draft?.kind === "reschedule" && conversation.draft.options) {
    const picked = matchOption(text, conversation.draft.options);
    if (picked && conversation.draft.appointmentId) {
      const result = rescheduleBooking(store, {
        appointmentId: conversation.draft.appointmentId,
        start: picked.start,
        staffId: picked.staffId,
        now: input.now,
      });
      if (!result.ok) return finish(`${result.error}`);
      conversation.draft = null;
      push(store, "owner", "agent", `${customer.name} moved to ${formatWhen(result.appointment.start, input.now)}.`, input.now);
      settlePendingBlock(store, input.now);
      return finish(`You're moved to ${formatWhen(result.appointment.start, input.now)} with ${staffName(store, result.appointment.staffId)}. I'll remind you the day before.`);
    }
  }

  if (/cancel/i.test(lower)) {
    const list = upcoming(store, customer.id, input.now);
    if (!list.length) return finish(`${disclose(store, conversation)}I can't see an upcoming appointment under this chat.`);
    const target = list[0];
    conversation.draft = { kind: "cancel", appointmentId: target.id };
    return finish(
      `I'll cancel your ${target.serviceName.toLowerCase()} ${formatWhen(target.start, input.now)} if you want me to. Shall I?`,
    );
  }

  if (/reschedul|move (my|it|the)|another (time|day)|different (time|day)|change (my|the) (appointment|booking|time)/i.test(lower)) {
    const list = upcoming(store, customer.id, input.now);
    if (!list.length) return finish(`${disclose(store, conversation)}I can't see an appointment to move. Would you like to book one?`);
    const target = list[0];
    const when = parseWhen(text, input.now);
    const dayFrom = when.date ? atTime(when.date, "00:00") : null;
    const dayTo = when.date ? atTime(addLondonDays(when.date, 1), "00:00") : null;
    const slots = checkAvailability(store, {
      serviceId: target.serviceId,
      from: dayFrom && dayFrom > input.now ? dayFrom : input.now,
      to: dayTo ?? new Date(input.now.getTime() + 8 * 86_400_000),
      now: input.now,
      excludeAppointmentId: target.id,
      earliestMinute: when.after ? minutesOfDay(when.after) : undefined,
      limit: 3,
    });
    conversation.draft = { kind: "reschedule", appointmentId: target.id, options: slots };
    if (!slots.length) return finish(`I can't see a free time ${when.date ? "that day" : "this week"}. I've left the original where it is.`);
    return finish(`Your ${target.serviceName.toLowerCase()} is ${formatWhen(target.start, input.now)}. I can move it to ${describeSlots(store, slots)}. The original stays until you pick one.`);
  }

  if (/\b(kids?|children|child|toddler|colou?r(ing)?|dye|bleach|perm|highlights|braids|extensions)\b/i.test(lower) && !store.services.some((item) => item.active && new RegExp(`\\b${item.name.toLowerCase()}\\b`).test(lower) && /kid|child|colou?r|dye|bleach|perm|highlight|braid|extension/.test(item.name.toLowerCase()))) {
    return finish(
      escalate(
        store,
        conversation,
        "Asked about something that isn't on the list",
        `${disclose(store, conversation)}That isn't on our list, so I won't guess. I've asked the shop and they'll confirm here.`,
        input.now,
      ),
    );
  }

  const service = matchService(store, text);
  if (service && /how much|price|cost|what(?:'s| is) the price/i.test(lower)) {
    return finish(`${disclose(store, conversation)}A ${service.name.toLowerCase()} is ${formatMoney(service.pricePence)} and takes about ${service.durationMinutes} minutes.`);
  }
  if (/how much|price list|what do you charge/i.test(lower) && !service) {
    const lines = store.services.filter((item) => item.active).map((item) => `${item.name} ${formatMoney(item.pricePence)}`);
    return finish(`${disclose(store, conversation)}${lines.join(". ")}.`);
  }
  if (service && /book|appointment|come in|slot|available|tomorrow|today|can i get|i'd like|i would like|i want/i.test(lower)) {
    return finish(`${disclose(store, conversation)}${offer(store, conversation, service, text, input.now, customer)}`);
  }
  if (/what (services|do you do)|menu|price list/i.test(lower)) {
    const lines = store.services.filter((item) => item.active).map((item) => `${item.name}, ${formatMoney(item.pricePence)}, ${item.durationMinutes} minutes`);
    return finish(`${disclose(store, conversation)}We do ${lines.join("; ")}.`);
  }
  if (/where|address|location|how do i find/i.test(lower)) {
    return finish(`${disclose(store, conversation)}We're at ${store.business.address}.`);
  }
  if (/open|hours|when are you|what time do you|close/i.test(lower)) {
    const asked = parseWhen(text, input.now).date;
    if (asked) {
      const day = store.business.hours[londonParts(atTime(asked, "12:00") ?? input.now).weekday];
      const label = formatWhen(atTime(asked, "12:00")?.toISOString() ?? input.now.toISOString(), input.now).replace(/ at .*/, "");
      const closed = day.closed || store.business.closedDates.includes(asked);
      return finish(
        `${disclose(store, conversation)}${closed ? `We're closed ${/^(today|tomorrow)$/.test(label) ? label : `on ${label}`}.` : `${label.charAt(0).toUpperCase()}${label.slice(1)} we're open ${clock(day.open)} to ${clock(day.close)}.`}`,
      );
    }
    return finish(`${disclose(store, conversation)}${hoursReply(store, input.now)}`);
  }
  if (/my appointment|when am i/i.test(lower)) {
    const list = upcoming(store, customer.id, input.now);
    if (!list.length) return finish(`${disclose(store, conversation)}I can't see an upcoming appointment on this chat.`);
    return finish(`You're booked for a ${list[0].serviceName.toLowerCase()} ${formatWhen(list[0].start, input.now)} with ${staffName(store, list[0].staffId)}.`);
  }
  if (service) {
    return finish(
      `${disclose(store, conversation)}A ${service.name.toLowerCase()} is ${formatMoney(service.pricePence)}, about ${service.durationMinutes} minutes. Want me to find a time?`,
    );
  }
  if (/do you (do|offer)|can you do|have you got|colour|color|kids|children/i.test(lower)) {
    return finish(
      escalate(
        store,
        conversation,
        "Question I don't have an answer for",
        `${disclose(store, conversation)}I don't have that on the list, so I won't guess. I've asked the shop and they'll confirm.`,
        input.now,
      ),
    );
  }
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/i.test(lower)) {
    return finish(`${disclose(store, conversation)}What can I help with — a price, a time, or something else?`);
  }
  if (input.attachment?.kind === "image") {
    return finish(
      escalate(
        store,
        conversation,
        "Photo I can't judge",
        `${disclose(store, conversation)}Thanks for the photo. I can't decide a service from it, so I've asked the shop to look.`,
        input.now,
      ),
    );
  }
  return finish(
    escalate(
      store,
      conversation,
      "Message I couldn't place",
      `${disclose(store, conversation)}I'm not sure about that one, so I haven't guessed. I've asked the shop to reply.`,
      input.now,
    ),
  );
}
