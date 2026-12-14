/**
 * Every event time is a "wall-clock" timestamp: the local date and time the
 * user sees, encoded as if it were UTC. The server (UTC on Vercel) and the
 * phone therefore always agree on which day an event belongs to. Only use
 * getUTC* / timeZone: "UTC" to read these values.
 */
export const MIN = 60_000;
export const DAY = 1440 * MIN;

export type PeriodKind = "day" | "week" | "month" | "year";

export function nowWall(): number {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * MIN) / MIN) * MIN;
}

/** Same clock with seconds, for the running timer. */
export function nowExact(): number {
  const d = new Date();
  return d.getTime() - d.getTimezoneOffset() * MIN;
}

export const dayStart = (t: number) => Math.floor(t / DAY) * DAY;
export const minutesOf = (t: number) => Math.round((t - dayStart(t)) / MIN);

/** Weeks start on Monday (1 Jan 1970 was a Thursday). */
export function weekStart(t: number) {
  const d = Math.floor(t / DAY);
  return (d - ((((d + 3) % 7) + 7) % 7)) * DAY;
}

export function periodOf(kind: PeriodKind, t: number): { start: number; end: number } {
  if (kind === "day") return { start: dayStart(t), end: dayStart(t) + DAY };
  if (kind === "week") return { start: weekStart(t), end: weekStart(t) + 7 * DAY };
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  return kind === "month"
    ? { start: Date.UTC(y, m), end: Date.UTC(y, m + 1) }
    : { start: Date.UTC(y, 0), end: Date.UTC(y + 1, 0) };
}

export function shiftPeriod(kind: PeriodKind, t: number, by: 1 | -1): number {
  const p = periodOf(kind, t);
  return by === 1 ? p.end : periodOf(kind, p.start - MIN).start;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
  return (t: number) => f.format(t);
};
export const fmtTime = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const fmtDay = format({ weekday: "short", day: "numeric", month: "short" });
export const fmtLongDay = format({ weekday: "long", day: "numeric", month: "long" });
export const fmtDate = format({ day: "numeric", month: "short", year: "numeric" });
export const fmtWeekday = format({ weekday: "short" });
export const fmtMonthShort = format({ month: "short" });
export const fmtDayMonth = format({ day: "numeric", month: "short" });
export const fmtDayNumber = format({ day: "numeric" });
const fmtMonth = format({ month: "long", year: "numeric" });

export function periodLabel(kind: PeriodKind, t: number, now: number): string {
  const { start, end } = periodOf(kind, t);
  if (kind === "day") {
    const today = dayStart(now);
    if (start === today) return "Today";
    if (start === today - DAY) return "Yesterday";
    return fmtDate(start);
  }
  if (kind === "week") return `${fmtDayMonth(start)} – ${fmtDate(end - DAY)}`;
  return kind === "month" ? fmtMonth(start) : String(new Date(start).getUTCFullYear());
}

export const fmtClock = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export function fmtDur(minutes: number): string {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h.toLocaleString("en")}h ${m % 60}m` : `${h.toLocaleString("en")}h`;
}

export const toDateInput = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * Turns "this day, from 23:30 to 07:00" into real start and end times.
 * Sleep is logged by the morning you woke up, so bedtime may fall on the day
 * before; any other event starts on the chosen day and may end on the next.
 */
export function resolveRange(day: number, startMin: number, endMin: number, sleep: boolean) {
  let start = day + startMin * MIN;
  let end = day + endMin * MIN;
  if (startMin > endMin) {
    if (sleep) start -= DAY;
    else end += DAY;
  }
  return { start, end };
}

/** Same, when the user left the date on automatic. */
export function resolveAuto(now: number, startMin: number, endMin: number, sleep: boolean) {
  const r = resolveRange(dayStart(now), startMin, endMin, sleep);
  // 23:00-00:30 logged just after midnight means last night, not tonight.
  return !sleep && startMin > endMin && r.start > now
    ? { start: r.start - DAY, end: r.end - DAY }
    : r;
}
