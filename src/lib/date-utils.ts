// src/lib/date-utils.ts
/**
 * Local-date helpers.
 *
 * `new Date("2026-10-01T00:00:00")` is parsed in LOCAL time, but
 * `toISOString()` converts it to UTC — in IST that shifts the date back by one
 * day. Exam dates are calendar days (never instants), so they must always be
 * handled in local time.
 */

/** YYYY-MM-DD of a Date, in LOCAL time (never UTC-shifted). */
export function toLocalIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD into a local-midnight Date. */
export function fromLocalIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date(NaN);
  return new Date(y, m - 1, d);
}

/** Adds days to a YYYY-MM-DD string, staying in local time. */
export function addDaysLocal(iso: string, days: number): string {
  const d = fromLocalIso(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setDate(d.getDate() + days);
  return toLocalIso(d);
}

/** Every calendar day between two inclusive local dates. */
export function dateRangeLocal(fromIso: string, toIso: string): string[] {
  const out: string[] = [];
  const start = fromLocalIso(fromIso);
  const end = fromLocalIso(toIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return out;
  if (start > end) return out;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    out.push(toLocalIso(d));
  }
  return out;
}

/** Weekday name of a YYYY-MM-DD, in local time. */
export function weekdayLocal(iso: string): string {
  const d = fromLocalIso(iso);
  if (Number.isNaN(d.getTime())) return "EXAM DAY";
  return [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ][d.getDay()];
}

/** DD.MM.YYYY display of a YYYY-MM-DD. */
export function formatDdMmYyyy(iso: string): string {
  if (!iso) return "";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

/**
 * Today's calendar date in India (Asia/Kolkata) as YYYY-MM-DD.
 *
 * Never derive a date from `toISOString()`: between 00:00 and 05:30 IST the UTC
 * date is still yesterday. Explicit part formatting keeps the result
 * YYYY-MM-DD regardless of the browser's locale.
 */
export function todayIST(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
