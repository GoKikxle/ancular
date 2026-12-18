import { londonParts } from "./time";

export function formatMoney(pence: number): string {
  const pounds = pence / 100;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(pounds) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(pounds);
}

export function formatTime(iso: string): string {
  const parts = londonParts(new Date(iso));
  const suffix = parts.hour >= 12 ? "pm" : "am";
  const hour = parts.hour % 12 || 12;
  const minute = String(parts.minute).padStart(2, "0");
  return `${hour}:${minute} ${suffix}`;
}

export function formatDay(iso: string, now = new Date()): string {
  const date = iso.length === 10 ? iso : londonParts(new Date(iso)).isoDate;
  const today = londonParts(now).isoDate;
  const tomorrowDate = londonParts(new Date(now.getTime() + 86_400_000));
  if (date === today) return "today";
  if (date === tomorrowDate.isoDate) return "tomorrow";
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(utc);
}

export function formatWhen(iso: string, now = new Date()): string {
  return `${formatDay(iso, now)} at ${formatTime(iso)}`;
}

export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("44") ? `0${digits.slice(2)}` : digits;
  if (local.startsWith("07") && local.length === 11) {
    return `${local.slice(0, 5)} ${local.slice(5, 8)} ${local.slice(8)}`;
  }
  if (local.startsWith("01") && local.length === 11) {
    return `${local.slice(0, 5)} ${local.slice(5)}`;
  }
  if (local.startsWith("020") && local.length === 11) {
    return `${local.slice(0, 3)} ${local.slice(3, 7)} ${local.slice(7)}`;
  }
  return raw;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

export function uid(): string {
  return crypto.randomUUID();
}
