import { formatWhen } from "./format";
import type { Service, Slot, Store, WeeklyHours } from "./types";
import { addLondonDays, atTime, londonParts, minutesOfDay, weekdayOf, zonedTimeToUtc } from "./time";

const DAY_NAMES: [string, number][] = [
  ["sunday", 0],
  ["sun", 0],
  ["monday", 1],
  ["mon", 1],
  ["tuesday", 2],
  ["tue", 2],
  ["tues", 2],
  ["wednesday", 3],
  ["wed", 3],
  ["thursday", 4],
  ["thu", 4],
  ["thurs", 4],
  ["friday", 5],
  ["fri", 5],
  ["saturday", 6],
  ["sat", 6],
];

const ALIASES: { phrase: string; name: string }[] = [
  { phrase: "cut and beard", name: "cut and beard" },
  { phrase: "haircut and beard", name: "cut and beard" },
  { phrase: "cut & beard", name: "cut and beard" },
  { phrase: "skin fade", name: "skin fade" },
  { phrase: "skinfade", name: "skin fade" },
  { phrase: "fade", name: "skin fade" },
  { phrase: "beard trim", name: "beard trim" },
  { phrase: "beard", name: "beard trim" },
  { phrase: "hot towel", name: "hot towel shave" },
  { phrase: "shave", name: "hot towel shave" },
  { phrase: "haircut", name: "cut" },
  { phrase: "hair cut", name: "cut" },
  { phrase: "cut", name: "cut" },
];

export function matchService(store: Store, text: string): Service | null {
  const hay = text.toLowerCase();
  let best: { length: number; service: Service } | null = null;
  for (const service of store.services) {
    if (!service.active) continue;
    const name = service.name.toLowerCase();
    if (hay.includes(name) && (!best || name.length > best.length)) {
      best = { length: name.length, service };
    }
  }
  for (const alias of ALIASES) {
    if (!hay.includes(alias.phrase)) continue;
    const service = store.services.find((item) => item.active && item.name.toLowerCase() === alias.name);
    if (!service) continue;
    if (!best || alias.phrase.length > best.length) best = { length: alias.phrase.length, service };
  }
  return best?.service ?? null;
}

export function matchCustomer(store: Store, text: string) {
  const hay = text.toLowerCase();
  const hits = store.customers.filter((customer) => {
    if (customer.deleted || !customer.name) return false;
    const name = customer.name.toLowerCase();
    const first = name.split(" ")[0];
    return hay.includes(name) || new RegExp(`\\b${first}\\b`).test(hay);
  });
  return hits;
}

function toHour(hour: number, minute: string | undefined, meridiem?: string) {
  let h = hour;
  const m = minute ? Number(minute) : 0;
  if (meridiem === "pm" && h < 12) h += 12;
  if (meridiem === "am" && h === 12) h = 0;
  if (!meridiem) {
    if (h >= 1 && h <= 7) h += 12;
  }
  if (h > 23 || m > 59) return undefined;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function parseWhen(text: string, now: Date) {
  const lower = text.toLowerCase();
  const today = londonParts(now).isoDate;
  let date: string | undefined;
  if (/\btoday\b/.test(lower)) date = today;
  else if (/\btomorrow\b/.test(lower)) date = addLondonDays(today, 1);
  else {
    const forceNext = /\bnext\b/.test(lower);
    for (const [name, weekday] of DAY_NAMES) {
      if (!new RegExp(`\\b${name}\\b`).test(lower)) continue;
      let delta = (weekday - weekdayOf(today) + 7) % 7;
      if (delta === 0 && forceNext) delta = 7;
      date = addLondonDays(today, delta);
      break;
    }
  }
  const named = lower.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/,
  );
  if (named) {
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const month = months.findIndex((item) => named[2].startsWith(item)) + 1;
    const year = londonParts(now).year;
    const candidate = `${year}-${String(month).padStart(2, "0")}-${String(Number(named[1])).padStart(2, "0")}`;
    date = candidate < today ? `${year + 1}-${candidate.slice(5)}` : candidate;
  }
  let after: string | undefined;
  const afterMatch = lower.match(/\bafter\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (afterMatch) after = toHour(Number(afterMatch[1]), afterMatch[2], afterMatch[3]);
  let time: string | undefined;
  if (!afterMatch) {
    const clock = lower.match(/\b(?:at\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?\b/);
    const ampm = lower.match(/\bat\s+(\d{1,2})\s*(am|pm)\b/) || lower.match(/\b(\d{1,2})\s*(am|pm)\b/);
    const atHour = lower.match(/\bat\s+(\d{1,2})\b/);
    if (clock) time = toHour(Number(clock[1]), clock[2], clock[3]);
    else if (ampm) time = toHour(Number(ampm[1]), undefined, ampm[2]);
    else if (atHour) time = toHour(Number(atHour[1]), undefined);
  }
  let part: "morning" | "afternoon" | "evening" | undefined;
  if (/\bmorning\b/.test(lower)) part = "morning";
  else if (/\bafternoon\b/.test(lower)) part = "afternoon";
  else if (/\bevening\b|\bafter work\b/.test(lower)) part = "evening";
  return { date, time, after, part };
}

export function describeSlots(store: Store, slots: Slot[]) {
  return slots
    .map((slot) => {
      const staff = store.staff.find((member) => member.id === slot.staffId);
      return `${formatSlot(slot)} with ${staff?.name ?? "us"}`;
    })
    .join(", or ");
}

export function formatSlot(slot: Slot) {
  return formatWhen(slot.start);
}

export function matchOption(text: string, slots: Slot[]): Slot | null {
  const lower = text.trim().toLowerCase();
  if (!slots.length) return null;
  if (/^(yes|yeah|yep|please|that one|that works|book it|go on)\b/.test(lower) && slots.length === 1) return slots[0];
  if (/^(the )?first\b|^1$/.test(lower)) return slots[0];
  if (/^(the )?second\b|^2$/.test(lower)) return slots[1] ?? null;
  if (/^(the )?third\b|^3$/.test(lower)) return slots[2] ?? null;
  const clock = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (!clock) return null;
  const hhmm = toHour(Number(clock[1]), clock[2], clock[3]);
  if (!hhmm) return null;
  return (
    slots.find((slot) => {
      const parts = londonParts(new Date(slot.start));
      return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}` === hhmm;
    }) ?? null
  );
}

export function slotOnDate(date: string, hhmm: string, duration: number, staffId: string): Slot | null {
  const start = atTime(date, hhmm);
  if (!start) return null;
  const end = new Date(start.getTime() + duration * 60_000);
  return { start: start.toISOString(), end: end.toISOString(), staffId };
}

export function poundsFrom(text: string): number | null {
  const match = text.match(/£\s*(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(?:pounds|quid)\b/i);
  if (!match) return null;
  return Math.round(Number(match[1] || match[2]) * 100);
}

export function parsePriceList(text: string) {
  const services: { name: string; pricePence: number; durationMinutes: number }[] = [];
  for (const line of text.split(/\n|,|(?<=\d)\s+(?=[A-Z])/)) {
    const match = line.match(
      /^\s*([A-Za-z][A-Za-z &'’-]{1,40}?)\s*(?:—|-|:)\s*£?\s*(\d+(?:\.\d{1,2})?)\s*(?:—|-|:)?\s*(\d+)?\s*(?:min|mins|minutes)?/i,
    );
    if (!match) continue;
    services.push({
      name: match[1].trim(),
      pricePence: Math.round(Number(match[2]) * 100),
      durationMinutes: match[3] ? Number(match[3]) : 30,
    });
  }
  return services;
}

export function parseHours(text: string): WeeklyHours | null {
  const lower = text.toLowerCase();
  const hours: WeeklyHours = [
    { closed: true },
    { closed: true },
    { closed: true },
    { closed: true },
    { closed: true },
    { closed: true },
    { closed: true },
  ];
  const closed = lower.match(/closed\s+([a-z\s,&and]+)/);
  if (closed) {
    for (const [name, weekday] of DAY_NAMES) {
      if (new RegExp(`\\b${name}\\b`).test(closed[1])) hours[weekday] = { closed: true };
    }
  }
  const range =
    /(\b(?:mon|monday|tue|tues|tuesday|wed|wednesday|thu|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b)\s*(?:to|-|–)\s*(\b(?:mon|monday|tue|tues|tuesday|wed|wednesday|thu|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|-|–)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/gi;
  const single =
    /(\b(?:mon|monday|tue|tues|tuesday|wed|wednesday|thu|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|-|–)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/gi;
  let found = false;
  const dayIndex = (name: string) => DAY_NAMES.find((item) => item[0] === name.toLowerCase())?.[1];
  const clock = (value: string) => {
    const match = value.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
    return match ? toHour(Number(match[1]), match[2], match[3]) : undefined;
  };
  for (const match of lower.matchAll(range)) {
    const from = dayIndex(match[1]);
    const to = dayIndex(match[2]);
    const open = clock(match[3]);
    const close = clock(match[4]);
    if (from === undefined || to === undefined || !open || !close) continue;
    found = true;
    let day = from;
    for (let i = 0; i < 7; i += 1) {
      hours[day] = { closed: false, open, close };
      if (day === to) break;
      day = (day + 1) % 7;
    }
  }
  for (const match of lower.matchAll(single)) {
    const day = dayIndex(match[1]);
    const open = clock(match[2]);
    const close = clock(match[3]);
    if (day === undefined || !open || !close) continue;
    if (hours[day].closed === false) continue;
    hours[day] = { closed: false, open, close };
    found = true;
  }
  return found ? hours : null;
}

export function describeHours(hours: WeeklyHours) {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const bits = hours.map((day, index) => {
    if (day.closed) return `${names[index]} closed`;
    return `${names[index]} ${day.open}–${day.close}`;
  });
  return bits.join(", ");
}

export function partWindow(part?: "morning" | "afternoon" | "evening") {
  if (part === "morning") return { earliest: minutesOfDay("09:00"), latest: minutesOfDay("12:00") };
  if (part === "afternoon") return { earliest: minutesOfDay("12:00"), latest: minutesOfDay("17:00") };
  if (part === "evening") return { earliest: minutesOfDay("17:00"), latest: minutesOfDay("21:00") };
  return {};
}

export function januaryDate(now: Date) {
  const year = londonParts(now).year;
  const thisYear = zonedTimeToUtc(year, 1, 1, 0, 1);
  if (thisYear && thisYear > now) return thisYear;
  return zonedTimeToUtc(year + 1, 1, 1, 0, 1)!;
}
