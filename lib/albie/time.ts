export const TZ = "Europe/London";

export type LondonParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  isoDate: string;
};

export function londonParts(date: Date): LondonParts {
  const dtf = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const map: Record<string, string> = {};
  for (const part of dtf.formatToParts(date)) map[part.type] = part.value;
  let hour = Number(map.hour);
  if (hour === 24) hour = 0;
  const weekdayName = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
  }).format(date);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekdayName);
  const month = map.month;
  const day = map.day;
  return {
    year: Number(map.year),
    month: Number(month),
    day: Number(day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday,
    isoDate: `${map.year}-${month}-${day}`,
  };
}

function offsetMs(instant: Date): number {
  const parts = londonParts(instant);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - instant.getTime();
}

/** Wall-clock time in Europe/London, or null if that local time does not exist. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date | null {
  const wall = Date.UTC(year, month - 1, day, hour, minute, 0);
  let t = wall;
  for (let i = 0; i < 4; i += 1) {
    const next = wall - offsetMs(new Date(t));
    if (next === t) break;
    t = next;
  }
  const date = new Date(t);
  const parts = londonParts(date);
  if (
    parts.year !== year ||
    parts.month !== month ||
    parts.day !== day ||
    parts.hour !== hour ||
    parts.minute !== minute
  ) {
    return null;
  }
  return date;
}

export function addLondonDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const noon = zonedTimeToUtc(year, month, day, 12, 0);
  if (!noon) return isoDate;
  return londonParts(new Date(noon.getTime() + days * 86_400_000)).isoDate;
}

export function weekdayOf(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  const noon = zonedTimeToUtc(year, month, day, 12, 0);
  return noon ? londonParts(noon).weekday : 0;
}

export function startOfWeek(isoDate: string): string {
  const weekday = weekdayOf(isoDate);
  const delta = weekday === 0 ? -6 : 1 - weekday;
  return addLondonDays(isoDate, delta);
}

export function minutesOfDay(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number);
  return hour * 60 + minute;
}

export function hhmm(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function atTime(isoDate: string, hhmmValue: string): Date | null {
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = hhmmValue.split(":").map(Number);
  return zonedTimeToUtc(year, month, day, hour, minute);
}

export function dayBounds(isoDate: string): { start: Date; end: Date } | null {
  const start = atTime(isoDate, "00:00");
  const next = atTime(addLondonDays(isoDate, 1), "00:00");
  if (!start || !next) return null;
  return { start, end: next };
}
