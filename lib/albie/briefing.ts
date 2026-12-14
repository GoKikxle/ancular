import { checkAvailability } from "./booking";
import { firstName, formatTime } from "./format";
import type { Store } from "./types";
import { addLondonDays, londonParts, weekdayOf } from "./time";

export function greeting(now: Date) {
  const hour = londonParts(now).hour;
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

function appointmentsOn(store: Store, isoDate: string) {
  return store.appointments.filter((item) => {
    if (!["confirmed", "pending_confirmation", "requested", "in_progress"].includes(item.status)) return false;
    return londonParts(new Date(item.start)).isoDate === isoDate;
  });
}

export function buildBriefing(store: Store, now: Date) {
  const owner = store.staff.find((member) => member.role === "owner");
  const name = firstName(owner?.name || "there");
  const today = londonParts(now).isoDate;
  const closedToday = store.business.hours[londonParts(now).weekday].closed;
  let focus = today;
  if (closedToday) {
    for (let i = 1; i < 8; i += 1) {
      const date = addLondonDays(today, i);
      if (!store.business.hours[weekdayOf(date)].closed && !store.business.closedDates.includes(date)) {
        focus = date;
        break;
      }
    }
  }
  const items = appointmentsOn(store, focus);
  const newcomers = new Set(
    items
      .map((item) => store.customers.find((customer) => customer.id === item.customerId))
      .filter((customer) => customer && now.getTime() - new Date(customer.createdAt).getTime() < 14 * 86_400_000)
      .map((customer) => customer!.id),
  );
  const slot = checkAvailability(store, {
    serviceId: store.services.find((service) => service.active)?.id ?? "",
    from: now,
    to: new Date(now.getTime() + 8 * 86_400_000),
    now,
    limit: 1,
  })[0];
  const attention = store.conversations.filter((item) => item.channel !== "owner" && item.status === "needs_attention").length;
  const review = [...store.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const recentReview = review && now.getTime() - new Date(review.createdAt).getTime() < 3 * 86_400_000;
  const dayLabel = focus === today ? "Today you've" : `${focus === addLondonDays(today, 1) ? "Tomorrow you've" : "Next open day you've"}`;
  const count = items.length;
  let body = "";
  if (closedToday) body += "You're closed today. ";
  body += `${dayLabel} got ${count} appointment${count === 1 ? "" : "s"}`;
  if (newcomers.size) body += `, including ${newcomers.size} new ${newcomers.size === 1 ? "customer" : "customers"}`;
  body += ". ";
  if (slot) body += `There's a free slot at ${formatTime(slot.start)}. `;
  if (attention) body += `${attention} ${attention === 1 ? "enquiry needs" : "enquiries need"} you. `;
  if (recentReview) body += "You also received a new Google review recently.";
  return { title: `${greeting(now)}, ${name}.`, body: body.trim() };
}

export function attentionItems(store: Store) {
  const items: { href: string; title: string; detail: string }[] = [];
  for (const conversation of store.conversations) {
    if (conversation.channel === "owner" || conversation.status !== "needs_attention") continue;
    const customer = store.customers.find((item) => item.id === conversation.customerId);
    items.push({
      href: `/inbox/${conversation.id}`,
      title: customer?.name || "A customer",
      detail: conversation.attentionReason || "Needs you",
    });
  }
  for (const review of store.reviews) {
    if (review.rating <= 3 && !review.response) {
      items.push({ href: "/reviews", title: `${review.author}'s review`, detail: `${review.rating} out of 5, still unanswered` });
    }
  }
  return items;
}
