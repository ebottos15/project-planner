/**
 * Date helpers. All calendar dates are plain "YYYY-MM-DD" strings (all-day
 * events). Arithmetic is done in UTC to avoid timezone drift.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"]; // index = getUTCDay()
export const WEEKDAY_LABEL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTH_LABEL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Parse "YYYY-MM-DD" to a Date at UTC midnight. */
export function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Format a Date to "YYYY-MM-DD" (UTC). */
export function toYmd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(ymd: string, n: number): string {
  return toYmd(new Date(parseYmd(ymd).getTime() + n * DAY_MS));
}

/** Whole days from a to b (b - a). Negative if b is before a. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / DAY_MS);
}

/** Monday-based start of the week containing ymd. */
export function startOfWeek(ymd: string): string {
  const d = parseYmd(ymd);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // shift back to Monday
  return addDays(ymd, diff);
}

export function startOfMonth(ymd: string): string {
  const d = parseYmd(ymd);
  return toYmd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
}

export function endOfMonth(ymd: string): string {
  const d = parseYmd(ymd);
  return toYmd(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

/** Inclusive list of "YYYY-MM-DD" from `from` to `to`. */
export function enumerateDays(from: string, to: string): string[] {
  const out: string[] = [];
  const n = daysBetween(from, to);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}

export function dayOfMonth(ymd: string): number {
  return parseYmd(ymd).getUTCDate();
}

export function weekdayShort(ymd: string): string {
  return WEEKDAY_SHORT[parseYmd(ymd).getUTCDay()];
}

export function isWeekend(ymd: string): boolean {
  const day = parseYmd(ymd).getUTCDay();
  return day === 0 || day === 6;
}

export function sameMonth(a: string, b: string): boolean {
  const da = parseYmd(a);
  const db = parseYmd(b);
  return da.getUTCFullYear() === db.getUTCFullYear() && da.getUTCMonth() === db.getUTCMonth();
}

/** "Jun 18", optionally with year. */
export function shortDate(ymd: string, withYear = false): string {
  const d = parseYmd(ymd);
  const m = MONTH_LABEL[d.getUTCMonth()].slice(0, 3);
  return withYear ? `${m} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : `${m} ${d.getUTCDate()}`;
}

/** "Jun 15 – 21" style range label. */
export function rangeLabel(from: string, to: string): string {
  const a = parseYmd(from);
  const b = parseYmd(to);
  const ma = MONTH_LABEL[a.getUTCMonth()].slice(0, 3);
  const mb = MONTH_LABEL[b.getUTCMonth()].slice(0, 3);
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) {
    return `${ma} ${a.getUTCDate()} – ${b.getUTCDate()}, ${b.getUTCFullYear()}`;
  }
  return `${ma} ${a.getUTCDate()} – ${mb} ${b.getUTCDate()}, ${b.getUTCFullYear()}`;
}

/** Today as "YYYY-MM-DD" in the local timezone, normalised to a UTC ymd. */
export function todayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The 6-week (42 day) grid covering the month containing ymd, Monday-first. */
export function monthGridDays(ymd: string): string[] {
  const first = startOfMonth(ymd);
  const gridStart = startOfWeek(first);
  return enumerateDays(gridStart, addDays(gridStart, 41));
}
