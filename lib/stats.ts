import { NAP, OTHER, SLEEP } from "./categories";
import { DAY, MIN, dayStart, fmtDayNumber, fmtMonthShort, fmtWeekday, minutesOf, periodOf, type PeriodKind } from "./time";
import type { TimeEvent } from "./types";

/** Minutes of an event that fall inside the window. */
export const minutesIn = (e: TimeEvent, from: number, to: number) =>
  Math.max(0, Math.min(e.end, to) - Math.max(e.start, from)) / MIN;

export const within = (events: TimeEvent[], from: number, to: number) =>
  events.filter((e) => e.start < to && e.end > from).sort((a, b) => a.start - b.start);

export function byCategory(events: TimeEvent[], from: number, to: number, known: Set<string>) {
  const out = new Map<string, number>();
  for (const e of events) {
    const m = minutesIn(e, from, to);
    const id = known.has(e.categoryId) ? e.categoryId : OTHER;
    if (m) out.set(id, (out.get(id) ?? 0) + m);
  }
  return out;
}

export type TitleTotal = { title: string; minutes: number; count: number; categoryId: string };

export const titleKey = (s: string) => s.normalize("NFC").trim().toLowerCase();

export function byTitle(events: TimeEvent[], from: number, to: number): TitleTotal[] {
  const out = new Map<string, TitleTotal>();
  for (const e of events) {
    const minutes = minutesIn(e, from, to);
    if (!minutes) continue;
    const key = titleKey(e.title);
    const t = out.get(key);
    if (t) {
      t.minutes += minutes;
      t.count++;
    } else out.set(key, { title: e.title, minutes, count: 1, categoryId: e.categoryId });
  }
  return [...out.values()].sort((a, b) => b.minutes - a.minutes);
}

/** Minutes covered by at least one event, so overlaps count once. */
export function coveredMinutes(events: TimeEvent[], from: number, to: number): number {
  let total = 0;
  let cursor = from;
  for (const e of within(events, from, to)) {
    const s = Math.max(e.start, cursor);
    const end = Math.min(e.end, to);
    if (end > s) {
      total += end - s;
      cursor = end;
    }
  }
  return total / MIN;
}

export type Gap = { start: number; end: number };

export function gaps(events: TimeEvent[], from: number, to: number, minLength = 15 * MIN): Gap[] {
  const out: Gap[] = [];
  let cursor = from;
  for (const e of within(events, from, to)) {
    if (e.start - cursor >= minLength) out.push({ start: cursor, end: e.start });
    cursor = Math.max(cursor, e.end);
  }
  if (to - cursor >= minLength) out.push({ start: cursor, end: to });
  return out;
}

export type Bucket = { label: string; start: number; end: number };

/** Week -> days, month -> weeks, year -> months. */
export function buckets(kind: PeriodKind, t: number): Bucket[] {
  const p = periodOf(kind, t);
  const step: PeriodKind = kind === "year" ? "month" : kind === "month" ? "week" : "day";
  const out: Bucket[] = [];
  for (let s = p.start; s < p.end; ) {
    const end = Math.min(periodOf(step, s).end, p.end);
    const last = fmtDayNumber(end - DAY);
    const label =
      step === "day" ? fmtWeekday(s)
      : step === "month" ? fmtMonthShort(s)
      : fmtDayNumber(s) === last ? last : `${fmtDayNumber(s)}–${last}`;
    out.push({ label, start: s, end });
    s = end;
  }
  return out;
}

/* ---------- Sleep ---------- */

export type Night = { bed: number; wake: number; asleep: number };

export type RestDay = {
  /** The day you woke up. */
  day: number;
  /** null when only a nap was logged. */
  night: Night | null;
  /** Minutes napped. */
  naps: number;
  /** The entries behind this day. */
  events: TimeEvent[];
};

const MERGE_GAP = 90 * MIN;

/**
 * Groups sleep by the day you woke up, so bedtimes before and after midnight
 * land on the same night. Sleeps less than 90 minutes apart are one broken
 * night. The longest block of the day is the night; shorter ones and
 * everything in the Nap category count as naps.
 */
export function restDays(events: TimeEvent[]): RestDay[] {
  const blocks: (Night & { events: TimeEvent[] })[] = [];
  for (const e of events.filter((e) => e.categoryId === SLEEP).sort((a, b) => a.start - b.start)) {
    const last = blocks.at(-1);
    if (last && e.start - last.wake <= MERGE_GAP) {
      last.asleep += Math.max(0, e.end - Math.max(e.start, last.wake)) / MIN;
      last.wake = Math.max(last.wake, e.end);
      last.events.push(e);
    } else blocks.push({ bed: e.start, wake: e.end, asleep: (e.end - e.start) / MIN, events: [e] });
  }
  const days = new Map<number, RestDay>();
  const at = (day: number) => {
    const d = days.get(day) ?? { day, night: null, naps: 0, events: [] };
    days.set(day, d);
    return d;
  };
  for (const b of blocks) {
    // Sleep that ends after 20:00 is the beginning of the next night.
    const d = at(dayStart(b.wake + 240 * MIN));
    d.events.push(...b.events);
    if (!d.night) d.night = b;
    else if (b.asleep > d.night.asleep) {
      d.naps += d.night.asleep;
      d.night = b;
    } else d.naps += b.asleep;
  }
  for (const e of events)
    if (e.categoryId === NAP) {
      const d = at(dayStart(e.end));
      d.naps += (e.end - e.start) / MIN;
      d.events.push(e);
    }
  return [...days.values()].sort((a, b) => a.day - b.day);
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Night sleep only; naps never count towards the target. */
export function sleepSummary(list: Night[], target: number) {
  if (!list.length) return null;
  // Counted from noon, so 23:30 and 00:30 average to 00:00 and not to 12:00.
  const beds = list.map((n) => (minutesOf(n.bed) + 720) % 1440);
  const avgBed = mean(beds);
  return {
    asleep: mean(list.map((n) => n.asleep)),
    bedtime: avgBed - 720,
    wake: mean(list.map((n) => minutesOf(n.wake))),
    /** Typical distance from the average bedtime, in minutes. */
    spread: Math.sqrt(mean(beds.map((b) => (b - avgBed) ** 2))),
    /** Positive when you slept less than the target. */
    debt: list.reduce((d, n) => d + target - n.asleep, 0),
  };
}
