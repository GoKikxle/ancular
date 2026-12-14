import { formatDay, formatTime, uid } from "./format";
import type {
  Appointment,
  Message,
  Business,
  DaySchedule,
  Slot,
  Staff,
  Store,
  TimeBlock,
  WeeklyHours,
} from "./types";
import {
  addLondonDays,
  atTime,
  londonParts,
  minutesOfDay,
  weekdayOf,
} from "./time";

const BUSY = new Set(["requested", "pending_confirmation", "confirmed", "in_progress", "completed"]);

export type BookingResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; error: string };

function staffById(store: Store, id: string) {
  return store.staff.find((member) => member.id === id);
}

function serviceById(store: Store, id: string) {
  return store.services.find((service) => service.id === id);
}

export function daySchedule(business: Business, staff: Staff, isoDate: string): DaySchedule {
  if (business.closedDates.includes(isoDate)) return { closed: true };
  const weekday = weekdayOf(isoDate);
  const shop = business.hours[weekday];
  const own = staff.hours?.[weekday];
  if (!own) return shop;
  if (shop.closed || own.closed) return { closed: true };
  const open = own.open > shop.open ? own.open : shop.open;
  const close = own.close < shop.close ? own.close : shop.close;
  if (open >= close) return { closed: true };
  return { closed: false, open, close };
}

function overlaps(start: number, end: number, otherStart: number, otherEnd: number) {
  return start < otherEnd && end > otherStart;
}

function busyForStaff(store: Store, staffId: string, dayStart: number, dayEnd: number, excludeId?: string) {
  const intervals: { start: number; end: number }[] = [];
  for (const appointment of store.appointments) {
    if (appointment.staffId !== staffId || appointment.id === excludeId) continue;
    if (!BUSY.has(appointment.status)) continue;
    const start = new Date(appointment.start).getTime();
    const end = new Date(appointment.end).getTime() + store.business.bufferMinutes * 60_000;
    if (overlaps(start, end, dayStart, dayEnd)) intervals.push({ start, end });
  }
  for (const block of store.blocks) {
    if (block.staffId && block.staffId !== staffId) continue;
    const start = new Date(block.start).getTime();
    const end = new Date(block.end).getTime();
    if (overlaps(start, end, dayStart, dayEnd)) intervals.push({ start, end });
  }
  const staff = staffById(store, staffId);
  if (staff) {
    for (const brk of staff.breaks) {
      if (weekdayOf(londonParts(new Date(dayStart)).isoDate) !== brk.weekday) continue;
      const iso = londonParts(new Date(dayStart)).isoDate;
      const start = atTime(iso, brk.start);
      const end = atTime(iso, brk.end);
      if (start && end) intervals.push({ start: start.getTime(), end: end.getTime() });
    }
  }
  return intervals;
}

export function slotIsFree(
  store: Store,
  staffId: string,
  startIso: string,
  endIso: string,
  excludeId?: string,
): boolean {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  return !busyForStaff(store, staffId, start, end, excludeId).some((interval) =>
    overlaps(start, end, interval.start, interval.end),
  );
}

function withinHours(store: Store, staff: Staff, start: Date, end: Date): string | null {
  const startParts = londonParts(start);
  const endParts = londonParts(end);
  if (startParts.isoDate !== endParts.isoDate) return "A booking has to finish the same day.";
  const schedule = daySchedule(store.business, staff, startParts.isoDate);
  if (schedule.closed) return `${staff.name} isn't working that day.`;
  const open = atTime(startParts.isoDate, schedule.open);
  const close = atTime(startParts.isoDate, schedule.close);
  if (!open || !close) return "That time doesn't exist on the clock.";
  if (start < open || end > close) return `That sits outside ${staff.name}'s hours.`;
  return null;
}

export function checkAvailability(
  store: Store,
  input: {
    serviceId: string;
    staffId?: string;
    from: Date;
    to: Date;
    now?: Date;
    earliestMinute?: number;
    latestMinute?: number;
    excludeAppointmentId?: string;
    bypassNotice?: boolean;
    limit?: number;
  },
): Slot[] {
  const service = serviceById(store, input.serviceId);
  if (!service || !service.active) return [];
  const staffList = store.staff.filter((member) => {
    if (!member.active) return false;
    if (input.staffId && member.id !== input.staffId) return false;
    if (service.staffIds.length && !service.staffIds.includes(member.id)) return false;
    return true;
  });
  const slots: Slot[] = [];
  const now = input.now ?? input.from;
  const fromDate = londonParts(input.from).isoDate;
  const toDate = londonParts(input.to).isoDate;
  let cursor = fromDate;
  const horizon = new Date(now.getTime() + store.business.horizonDays * 86_400_000);
  while (cursor <= toDate && slots.length < (input.limit ?? 48)) {
    for (const member of staffList) {
      if (slots.length >= (input.limit ?? 48)) break;
      const schedule = daySchedule(store.business, member, cursor);
      if (schedule.closed) continue;
      const openMins = Math.max(minutesOfDay(schedule.open), input.earliestMinute ?? 0);
      const closeMins = Math.min(minutesOfDay(schedule.close), input.latestMinute ?? 24 * 60);
      for (let minute = openMins; minute + service.durationMinutes <= closeMins; minute += 15) {
        const start = atTime(cursor, `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`);
        if (!start) continue;
        const end = new Date(start.getTime() + service.durationMinutes * 60_000);
        if (start < input.from || start > input.to) continue;
        if (!input.bypassNotice && start.getTime() < now.getTime() + store.business.minNoticeMinutes * 60_000) {
          continue;
        }
        if (start > horizon) continue;
        if (!slotIsFree(store, member.id, start.toISOString(), end.toISOString(), input.excludeAppointmentId)) {
          continue;
        }
        slots.push({ start: start.toISOString(), end: end.toISOString(), staffId: member.id });
        if (slots.length >= (input.limit ?? 48)) break;
      }
    }
    cursor = addLondonDays(cursor, 1);
  }
  return slots.sort((a, b) => a.start.localeCompare(b.start) || a.staffId.localeCompare(b.staffId));
}

export function createBooking(
  store: Store,
  input: {
    customerId: string;
    serviceId: string;
    staffId: string;
    start: string;
    source: Appointment["source"];
    idempotencyKey?: string;
    notes?: string;
    bypassNotice?: boolean;
    now: Date;
  },
): BookingResult {
  const existingKey = input.idempotencyKey ? store.idempotency[input.idempotencyKey] : undefined;
  if (existingKey) {
    const existing = store.appointments.find((item) => item.id === existingKey.id);
    if (existing) return { ok: true, appointment: existing };
  }
  const service = serviceById(store, input.serviceId);
  const staff = staffById(store, input.staffId);
  const customer = store.customers.find((item) => item.id === input.customerId && !item.deleted);
  if (!service || !service.active) return { ok: false, error: "That service isn't on the list." };
  if (!staff || !staff.active) return { ok: false, error: "That person isn't available." };
  if (!customer) return { ok: false, error: "I couldn't find that customer." };
  if (service.staffIds.length && !service.staffIds.includes(staff.id)) {
    return { ok: false, error: `${staff.name} doesn't do ${service.name}.` };
  }
  const start = new Date(input.start);
  const end = new Date(start.getTime() + service.durationMinutes * 60_000);
  if (Number.isNaN(start.getTime())) return { ok: false, error: "That time isn't clear." };
  const hoursError = withinHours(store, staff, start, end);
  if (hoursError) return { ok: false, error: hoursError };
  if (!input.bypassNotice) {
    const notice = store.business.minNoticeMinutes * 60_000;
    if (start.getTime() < input.now.getTime() + notice) {
      return { ok: false, error: "That's too soon. We need a bit more notice." };
    }
    const horizon = input.now.getTime() + store.business.horizonDays * 86_400_000;
    if (start.getTime() > horizon) return { ok: false, error: "That's further ahead than we take bookings." };
  }
  if (!slotIsFree(store, staff.id, start.toISOString(), end.toISOString())) {
    return { ok: false, error: "That time has just gone." };
  }
  const appointment: Appointment = {
    id: uid(),
    customerId: customer.id,
    serviceId: service.id,
    serviceName: service.name,
    staffId: staff.id,
    start: start.toISOString(),
    end: end.toISOString(),
    pricePence: service.pricePence,
    status: "confirmed",
    source: input.source,
    notes: input.notes ?? "",
    createdAt: input.now.toISOString(),
  };
  store.appointments.push(appointment);
  store.events.push({
    id: uid(),
    appointmentId: appointment.id,
    at: input.now.toISOString(),
    kind: "created",
    detail: `${service.name} with ${staff.name} at ${formatTime(appointment.start)}`,
  });
  if (input.idempotencyKey) {
    store.idempotency[input.idempotencyKey] = { kind: "appointment", id: appointment.id };
  }
  scheduleReminder(store, appointment);
  return { ok: true, appointment };
}

/**
 * Only the local test line actually reaches anyone. WhatsApp isn't connected,
 * so anything addressed to a WhatsApp chat is recorded but marked as not sent.
 */
export function deliveryFor(store: Store, conversationId: string): Message["delivery"] {
  const conversation = store.conversations.find((item) => item.id === conversationId);
  if (!conversation) return "suppressed";
  if (conversation.channel === "whatsapp") return "suppressed";
  return "sent";
}

export function scheduleReminder(store: Store, appointment: Appointment) {
  const conversation = store.conversations.find(
    (item) => item.customerId === appointment.customerId && item.channel !== "owner",
  );
  const staff = staffById(store, appointment.staffId);
  const due = new Date(new Date(appointment.start).getTime() - 24 * 60 * 60_000);
  store.notifications.push({
    id: uid(),
    type: "reminder",
    appointmentId: appointment.id,
    customerId: appointment.customerId,
    conversationId: conversation?.id,
    dueAt: due.toISOString(),
    status: "pending",
    body: `A reminder from ${store.business.name}: your ${appointment.serviceName.toLowerCase()} is tomorrow at ${formatTime(appointment.start)}${staff ? ` with ${staff.name}` : ""}. Reply if you need to move it.`,
  });
}

export function cancelReminders(store: Store, appointmentId: string) {
  for (const notification of store.notifications) {
    if (
      notification.appointmentId === appointmentId &&
      notification.type === "reminder" &&
      notification.status === "pending"
    ) {
      notification.status = "cancelled";
    }
  }
}

export function rescheduleBooking(
  store: Store,
  input: {
    appointmentId: string;
    start: string;
    staffId?: string;
    now: Date;
    bypassNotice?: boolean;
  },
): BookingResult {
  const appointment = store.appointments.find((item) => item.id === input.appointmentId);
  if (!appointment) return { ok: false, error: "I couldn't find that appointment." };
  if (appointment.status === "cancelled" || appointment.status === "completed" || appointment.status === "no_show") {
    return { ok: false, error: "That appointment can't be moved." };
  }
  const service = serviceById(store, appointment.serviceId);
  const staff = staffById(store, input.staffId ?? appointment.staffId);
  if (!service || !staff) return { ok: false, error: "I couldn't match the service." };
  const start = new Date(input.start);
  const end = new Date(start.getTime() + service.durationMinutes * 60_000);
  const hoursError = withinHours(store, staff, start, end);
  if (hoursError) return { ok: false, error: hoursError };
  if (!input.bypassNotice && start.getTime() < input.now.getTime() + store.business.minNoticeMinutes * 60_000) {
    return { ok: false, error: "That's too soon to move it to." };
  }
  if (!slotIsFree(store, staff.id, start.toISOString(), end.toISOString(), appointment.id)) {
    return { ok: false, error: "That time has just gone. The original booking is still in the diary." };
  }
  const previous = appointment.start;
  appointment.start = start.toISOString();
  appointment.end = end.toISOString();
  appointment.staffId = staff.id;
  store.events.push({
    id: uid(),
    appointmentId: appointment.id,
    at: input.now.toISOString(),
    kind: "rescheduled",
    detail: `From ${formatTime(previous)} to ${formatTime(appointment.start)}`,
  });
  cancelReminders(store, appointment.id);
  scheduleReminder(store, appointment);
  return { ok: true, appointment };
}

export function cancelBooking(
  store: Store,
  appointmentId: string,
  now: Date,
): BookingResult {
  const appointment = store.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return { ok: false, error: "I couldn't find that appointment." };
  if (appointment.status === "cancelled") return { ok: true, appointment };
  if (appointment.status === "completed") return { ok: false, error: "That visit has already happened." };
  appointment.status = "cancelled";
  appointment.cancelledAt = now.toISOString();
  cancelReminders(store, appointment.id);
  store.events.push({
    id: uid(),
    appointmentId: appointment.id,
    at: now.toISOString(),
    kind: "cancelled",
    detail: "Cancelled",
  });
  return { ok: true, appointment };
}

export function setAppointmentStatus(
  store: Store,
  appointmentId: string,
  status: Appointment["status"],
  now: Date,
): BookingResult {
  const appointment = store.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return { ok: false, error: "I couldn't find that appointment." };
  if (status === "cancelled") return cancelBooking(store, appointmentId, now);
  if (status === "no_show") {
    appointment.status = "no_show";
    cancelReminders(store, appointment.id);
    store.events.push({
      id: uid(),
      appointmentId: appointment.id,
      at: now.toISOString(),
      kind: "no_show",
      detail: "Marked as a no-show",
    });
    return { ok: true, appointment };
  }
  if (status === "completed") return completeAppointment(store, appointmentId, now);
  appointment.status = status;
  store.events.push({
    id: uid(),
    appointmentId: appointment.id,
    at: now.toISOString(),
    kind: status,
    detail: status,
  });
  return { ok: true, appointment };
}

export function completeAppointment(store: Store, appointmentId: string, now: Date): BookingResult {
  const appointment = store.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return { ok: false, error: "I couldn't find that appointment." };
  if (appointment.status === "cancelled" || appointment.status === "no_show") {
    return { ok: false, error: "That appointment isn't one to mark complete." };
  }
  appointment.status = "completed";
  cancelReminders(store, appointment.id);
  store.events.push({
    id: uid(),
    appointmentId: appointment.id,
    at: now.toISOString(),
    kind: "completed",
    detail: "Marked complete",
  });
  const customer = store.customers.find((item) => item.id === appointment.customerId);
  const already = store.invitations.some((item) => item.appointmentId === appointment.id);
  if (customer && customer.consent.reviews && store.policy.canInviteReviews && !already && store.business.reviewLink) {
    const due = new Date(now.getTime() + 2 * 60 * 60_000);
    const conversation = store.conversations.find(
      (item) => item.customerId === customer.id && item.channel !== "owner",
    );
    store.invitations.push({
      id: uid(),
      appointmentId: appointment.id,
      customerId: customer.id,
      status: "scheduled",
      dueAt: due.toISOString(),
    });
    store.notifications.push({
      id: uid(),
      type: "review_invite",
      appointmentId: appointment.id,
      customerId: customer.id,
      conversationId: conversation?.id,
      dueAt: due.toISOString(),
      status: "pending",
      body: `Thanks for coming into ${store.business.name} today. If you have a moment, an honest review helps other people choose us: ${store.business.reviewLink}`,
    });
  }
  return { ok: true, appointment };
}

export function conflictingAppointments(store: Store, start: string, end: string, staffId: string | null) {
  const from = new Date(start).getTime();
  const to = new Date(end).getTime();
  return store.appointments.filter((appointment) => {
    if (staffId && appointment.staffId !== staffId) return false;
    if (!["confirmed", "pending_confirmation", "requested", "in_progress"].includes(appointment.status)) return false;
    return overlaps(from, to, new Date(appointment.start).getTime(), new Date(appointment.end).getTime());
  });
}

export function addBlock(
  store: Store,
  block: Omit<TimeBlock, "id">,
): { ok: true; block: TimeBlock } | { ok: false; error: string; appointmentIds: string[] } {
  const conflicts = conflictingAppointments(store, block.start, block.end, block.staffId);
  if (conflicts.length) {
    return {
      ok: false,
      error: "There are bookings in that time. I haven't blocked it.",
      appointmentIds: conflicts.map((item) => item.id),
    };
  }
  const created: TimeBlock = { ...block, id: uid() };
  store.blocks.push(created);
  return { ok: true, block: created };
}

export function setServicePrice(store: Store, serviceId: string, pricePence: number, now: Date) {
  const service = serviceById(store, serviceId);
  if (!service) return { ok: false as const, error: "I couldn't find that service." };
  const previous = service.pricePence;
  service.pricePence = pricePence;
  store.audit.push({
    id: uid(),
    at: now.toISOString(),
    actor: "owner",
    action: "price_change",
    result: `${service.name} from ${previous} to ${pricePence} pence. Existing bookings kept their price.`,
  });
  return { ok: true as const, service, previous };
}

export function applyDuePriceChanges(store: Store, now: Date) {
  for (const change of store.priceChanges) {
    if (change.applied || new Date(change.effectiveAt) > now) continue;
    setServicePrice(store, change.serviceId, change.pricePence, now);
    change.applied = true;
  }
}

export function processDue(store: Store, now: Date) {
  applyDuePriceChanges(store, now);
  for (const notification of store.notifications) {
    if (notification.status !== "pending") continue;
    if (new Date(notification.dueAt) > now) continue;
    const appointment = notification.appointmentId
      ? store.appointments.find((item) => item.id === notification.appointmentId)
      : undefined;
    const customer = notification.customerId
      ? store.customers.find((item) => item.id === notification.customerId)
      : undefined;
    if (notification.type === "reminder") {
      if (!appointment || appointment.status === "cancelled" || appointment.status === "no_show" || appointment.status === "completed") {
        notification.status = "suppressed";
        continue;
      }
      if (!customer?.consent.reminders || !store.policy.canRemind || store.policy.paused) {
        notification.status = "suppressed";
        continue;
      }
    }
    if (notification.type === "review_invite") {
      if (!appointment || appointment.status !== "completed") {
        notification.status = "suppressed";
        continue;
      }
      if (!customer?.consent.reviews || !store.policy.canInviteReviews || store.policy.paused) {
        notification.status = "suppressed";
        const invite = store.invitations.find((item) => item.appointmentId === appointment.id);
        if (invite && invite.status === "scheduled") invite.status = "suppressed";
        continue;
      }
    }
    const delivery = notification.conversationId ? deliveryFor(store, notification.conversationId) : "suppressed";
    if (notification.conversationId) {
      store.messages.push({
        id: uid(),
        conversationId: notification.conversationId,
        role: "agent",
        body: notification.body,
        createdAt: now.toISOString(),
        delivery,
      });
    }
    notification.status = delivery === "sent" ? "sent" : "suppressed";
    if (notification.type === "review_invite" && appointment) {
      const invite = store.invitations.find((item) => item.appointmentId === appointment.id);
      if (invite) invite.status = delivery === "sent" ? "sent" : "suppressed";
    }
  }
}

export function closedHours(): WeeklyHours {
  const closed = { closed: true } as const;
  return [closed, closed, closed, closed, closed, closed, closed];
}

export function weekly(
  openDays: number[],
  open: string,
  close: string,
  saturday?: { open: string; close: string },
): WeeklyHours {
  const hours = closedHours();
  for (const day of openDays) {
    hours[day] = { closed: false, open, close };
  }
  if (saturday) hours[6] = { closed: false, open: saturday.open, close: saturday.close };
  return hours;
}

/**
 * Other times for a booking that has to move, skipping the window the owner wants blocked.
 */
export function alternativesFor(
  store: Store,
  appointment: Appointment,
  avoid: { start: string; end: string; staffId: string | null },
  now: Date,
  limit = 3,
): Slot[] {
  const from = new Date(avoid.start).getTime();
  const to = new Date(avoid.end).getTime();
  return checkAvailability(store, {
    serviceId: appointment.serviceId,
    from: now,
    to: new Date(now.getTime() + 10 * 86_400_000),
    now,
    excludeAppointmentId: appointment.id,
    limit: 40,
  })
    .filter((slot) => {
      if (avoid.staffId && slot.staffId !== avoid.staffId) return true;
      return !overlaps(new Date(slot.start).getTime(), new Date(slot.end).getTime(), from, to);
    })
    .slice(0, limit);
}

/**
 * When the owner asked Albie to offer people other times before blocking,
 * place the block as soon as nobody is left in the way.
 */
export function settlePendingBlock(store: Store, now: Date): string | null {
  const pending = store.pending;
  if (!pending || pending.kind !== "block" || !pending.offered) return null;
  if (conflictingAppointments(store, pending.start, pending.end, pending.staffId).length) return null;
  const placed = addBlock(store, {
    staffId: pending.staffId,
    start: pending.start,
    end: pending.end,
    reason: pending.reason,
  });
  if (!placed.ok) return null;
  store.pending = null;
  const note = `Everyone has moved, so I've blocked ${formatRange(pending.start, pending.end, now)}.`;
  store.messages.push({
    id: uid(),
    conversationId: "owner",
    role: "agent",
    body: note,
    createdAt: now.toISOString(),
    delivery: "sent",
  });
  return note;
}

export function formatRange(startIso: string, endIso: string, now: Date) {
  return `${formatDay(startIso, now)}, ${formatTime(startIso)} to ${formatTime(endIso)}`;
}
