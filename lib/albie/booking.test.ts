import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cancelBooking, createBooking, processDue, rescheduleBooking, setServicePrice, weekly } from "./booking";
import type { Store } from "./types";
import { londonParts, zonedTimeToUtc } from "./time";

function storeAt(now: Date): Store {
  const hours = weekly([2, 3, 4, 5], "09:00", "18:00", { open: "09:00", close: "16:00" });
  return {
    version: 1,
    business: {
      id: "hale",
      name: "Hale Barbers",
      category: "Barber",
      description: "",
      address: "12 Market Square, Stony Stratford",
      area: "Milton Keynes",
      phone: "01908496018",
      website: "",
      timezone: "Europe/London",
      hours,
      closedDates: [],
      bufferMinutes: 10,
      minNoticeMinutes: 0,
      horizonDays: 60,
      cancellationHours: 4,
      reviewLink: "https://example.com/review",
    },
    staff: [
      { id: "daniel", name: "Daniel", role: "owner", active: true, hours: null, breaks: [] },
      { id: "amara", name: "Amara", role: "staff", active: true, hours: null, breaks: [] },
    ],
    services: [
      {
        id: "fade",
        name: "Skin fade",
        description: "",
        pricePence: 2800,
        durationMinutes: 45,
        staffIds: ["daniel", "amara"],
        active: true,
      },
    ],
    customers: [
      {
        id: "james",
        name: "James",
        phone: "07700900111",
        createdAt: now.toISOString(),
        notes: "",
        preferredStaffId: "",
        consent: { reminders: true, reviews: true, promotional: false },
        deleted: false,
      },
      {
        id: "priya",
        name: "Priya",
        phone: "07700900222",
        createdAt: now.toISOString(),
        notes: "",
        preferredStaffId: "",
        consent: { reminders: true, reviews: true, promotional: false },
        deleted: false,
      },
    ],
    identities: [],
    conversations: [
      {
        id: "c-james",
        customerId: "james",
        channel: "test",
        ownership: "agent",
        status: "open",
        attentionReason: "",
        draft: null,
      },
    ],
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
      tone: "warm",
      greeting: "",
    },
    subscription: {
      plan: "team",
      status: "trialing",
      trialEndsAt: now.toISOString(),
      pricePence: 3900,
    },
    onboarding: {
      step: "summary",
      paused: false,
      messages: [],
      draft: {
        businessName: "",
        category: "",
        address: "",
        phone: "",
        ownerName: "",
        staffNames: [],
        services: [],
        hours: null,
        rules: "",
        escalate: "",
        testLine: false,
        reviewLink: "",
        reviewsSkipped: false,
        tested: false,
      },
    },
    pending: null,
    priceChanges: [],
    idempotency: {},
  };
}

function firstTuesday(year: number, month: number) {
  for (let day = 1; day <= 28; day += 1) {
    const noon = zonedTimeToUtc(year, month, day, 12, 0);
    if (noon && londonParts(noon).weekday === 2) return day;
  }
  throw new Error("no tuesday");
}

describe("booking engine", () => {
  it("keeps Europe/London offsets, including a time that does not exist", () => {
    const winter = zonedTimeToUtc(2026, 1, 15, 9, 30);
    const summer = zonedTimeToUtc(2026, 7, 15, 9, 30);
    assert.ok(winter);
    assert.ok(summer);
    assert.equal(winter.toISOString(), "2026-01-15T09:30:00.000Z");
    assert.equal(summer.toISOString(), "2026-07-15T08:30:00.000Z");
    assert.equal(londonParts(summer).hour, 9);
    assert.equal(zonedTimeToUtc(2026, 3, 29, 1, 30), null);
  });

  it("refuses a second booking for the same staff slot and allows another chair", () => {
    const now = new Date("2026-07-01T08:00:00.000Z");
    const store = storeAt(now);
    const day = firstTuesday(2026, 7);
    const start = zonedTimeToUtc(2026, 7, day, 10, 0)!.toISOString();
    const first = createBooking(store, {
      customerId: "james",
      serviceId: "fade",
      staffId: "daniel",
      start,
      source: "agent",
      now,
    });
    const second = createBooking(store, {
      customerId: "priya",
      serviceId: "fade",
      staffId: "daniel",
      start,
      source: "agent",
      now,
    });
    const otherChair = createBooking(store, {
      customerId: "priya",
      serviceId: "fade",
      staffId: "amara",
      start,
      source: "agent",
      now,
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, false);
    if (!second.ok) assert.match(second.error, /gone/);
    assert.equal(otherChair.ok, true);
    assert.equal(store.appointments.length, 2);
  });

  it("treats a repeated booking key as the same appointment", () => {
    const now = new Date("2026-07-01T08:00:00.000Z");
    const store = storeAt(now);
    const day = firstTuesday(2026, 7);
    const start = zonedTimeToUtc(2026, 7, day, 11, 0)!.toISOString();
    const input = {
      customerId: "james",
      serviceId: "fade",
      staffId: "daniel",
      start,
      source: "agent" as const,
      idempotencyKey: "msg-1",
      now,
    };
    const first = createBooking(store, input);
    const second = createBooking(store, input);
    assert.equal(first.ok && second.ok, true);
    if (first.ok && second.ok) assert.equal(first.appointment.id, second.appointment.id);
    assert.equal(store.appointments.length, 1);
  });

  it("leaves the original appointment when a move fails", () => {
    const now = new Date("2026-07-01T08:00:00.000Z");
    const store = storeAt(now);
    const day = firstTuesday(2026, 7);
    const ten = zonedTimeToUtc(2026, 7, day, 10, 0)!.toISOString();
    const eleven = zonedTimeToUtc(2026, 7, day, 11, 0)!.toISOString();
    const james = createBooking(store, {
      customerId: "james",
      serviceId: "fade",
      staffId: "daniel",
      start: ten,
      source: "manual",
      now,
    });
    createBooking(store, {
      customerId: "priya",
      serviceId: "fade",
      staffId: "daniel",
      start: eleven,
      source: "manual",
      now,
    });
    assert.equal(james.ok, true);
    if (!james.ok) return;
    const moved = rescheduleBooking(store, { appointmentId: james.appointment.id, start: eleven, now });
    assert.equal(moved.ok, false);
    assert.equal(james.appointment.start, ten);
    assert.equal(james.appointment.status, "confirmed");
  });

  it("cancels the reminder when the appointment is cancelled", () => {
    const now = new Date("2026-07-01T08:00:00.000Z");
    const store = storeAt(now);
    const day = firstTuesday(2026, 7);
    const start = zonedTimeToUtc(2026, 7, day, 15, 0)!.toISOString();
    const booked = createBooking(store, {
      customerId: "james",
      serviceId: "fade",
      staffId: "daniel",
      start,
      source: "agent",
      now,
    });
    assert.equal(booked.ok, true);
    if (!booked.ok) return;
    const reminder = store.notifications.find((item) => item.type === "reminder");
    assert.equal(reminder?.status, "pending");
    cancelBooking(store, booked.appointment.id, now);
    assert.equal(reminder?.status, "cancelled");
    processDue(store, new Date(new Date(start).getTime() - 60 * 60_000));
    assert.equal(store.messages.length, 0);
  });

  it("keeps the booked price when the service price changes", () => {
    const now = new Date("2026-01-10T09:00:00.000Z");
    const store = storeAt(now);
    const day = firstTuesday(2026, 1);
    const start = zonedTimeToUtc(2026, 1, day, 10, 0)!.toISOString();
    const booked = createBooking(store, {
      customerId: "james",
      serviceId: "fade",
      staffId: "daniel",
      start,
      source: "owner",
      now,
      bypassNotice: true,
    });
    assert.equal(booked.ok, true);
    if (!booked.ok) return;
    setServicePrice(store, "fade", 3000, now);
    assert.equal(booked.appointment.pricePence, 2800);
    assert.equal(store.services[0].pricePence, 3000);
  });

  it("offers 9:30 London in summer at 08:30 UTC", () => {
    const day = firstTuesday(2026, 7);
    const start = zonedTimeToUtc(2026, 7, day, 9, 30)!;
    assert.equal(start.toISOString().endsWith("08:30:00.000Z"), true);
    assert.equal(londonParts(start).hour, 9);
    assert.equal(londonParts(start).minute, 30);
  });
});
