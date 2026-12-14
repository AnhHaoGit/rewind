"use client";

import { useState } from "react";
import { COLORS, categoryOf } from "@/lib/categories";
import { buckets, byCategory, byTitle, coveredMinutes, minutesIn, within } from "@/lib/stats";
import { MIN, fmtDay, fmtDayMonth, fmtDur, fmtTime, periodLabel, periodOf, shiftPeriod, toDateInput, type PeriodKind } from "@/lib/time";
import type { Category, TimeEvent } from "@/lib/types";
import { Donut, TrendChart, type Slice } from "./charts";
import { useEvents, useNow, useProfile } from "./data";
import { EditModal } from "./event-form";
import { Goals } from "./goals";
import { Button, Dot, Empty, Icon, LoadError, PageTitle, Section, Segmented, Skeleton, Stat } from "./ui";

const KINDS = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]] as const;
const MAX_NAMES = 8;
const PAGE = 50;

function titleSlices(events: TimeEvent[], from: number, to: number): Slice[] {
  const all = byTitle(events, from, to);
  const keep = all.length > MAX_NAMES ? MAX_NAMES - 1 : all.length;
  const slices: Slice[] = all.slice(0, keep).map((t, i) => ({ id: `t${i}`, label: t.title, color: COLORS[i], minutes: t.minutes }));
  const rest = all.slice(keep);
  if (rest.length)
    slices.push({ id: "rest", label: `${rest.length} others`, color: "gray", minutes: rest.reduce((n, t) => n + t.minutes, 0) });
  return slices;
}

function Entries({ events, categories, kind, from, to }: { events: TimeEvent[]; categories: Category[]; kind: PeriodKind; from: number; to: number }) {
  const [view, setView] = useState<"entries" | "summary">("entries");
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<TimeEvent | null>(null);
  const summary = kind !== "day" && view === "summary";
  const extras = [...new Set(events.flatMap((e) => e.extra?.map(([k]) => k) ?? []))].slice(0, 8);
  // A day reads from morning to night, longer periods start with the latest.
  const rows = kind === "day" ? events : [...events].reverse();
  const titles = summary ? byTitle(events, from, to) : [];
  const count = summary ? titles.length : events.length;
  const cell = "px-3 py-3 first:pl-4 last:pr-4 sm:px-4 whitespace-nowrap";
  const head = `${cell} text-left text-[13px] font-medium text-muted`;
  const cat = (id: string) => {
    const c = categoryOf(categories, id);
    return (
      <span className="inline-flex items-center gap-2"><Dot color={c.color} />{c.name}</span>
    );
  };

  return (
    <Section
      title="All events"
      action={
        kind !== "day" && (
          <div className="w-52">
            <Segmented label="Table" options={[["entries", "Entries"], ["summary", "Summary"]] as const} value={view} onChange={(v) => { setView(v); setLimit(PAGE); }} />
          </div>
        )
      }
    >
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[15px] tabular-nums">
            <thead className="border-b border-line">
              <tr>
                <th className={head}>Event</th>
                {summary ? (
                  <>
                    <th className={`${head} text-right`}>Total</th>
                    <th className={`${head} text-right`}>Times</th>
                    <th className={head}>Category</th>
                  </>
                ) : (
                  <>
                    {kind !== "day" && <th className={head}>Date</th>}
                    <th className={head}>Start</th>
                    <th className={head}>End</th>
                    <th className={head}>Duration</th>
                    <th className={head}>Category</th>
                    {extras.map((k) => <th key={k} className={head}>{k}</th>)}
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {summary
                ? titles.slice(0, limit).map((t) => (
                    <tr key={t.title}>
                      <td className={`${cell} max-w-48 truncate font-medium`}>{t.title}</td>
                      <td className={`${cell} text-right`}>{fmtDur(t.minutes)}</td>
                      <td className={`${cell} text-right`}>{t.count}</td>
                      <td className={cell}>{cat(t.categoryId)}</td>
                    </tr>
                  ))
                : rows.slice(0, limit).map((e) => (
                    <tr key={e.id} onClick={() => setEditing(e)} className="cursor-pointer hover:bg-fill">
                      <td className={`${cell} max-w-48 font-medium`}>
                        <button type="button" className="block max-w-full truncate text-left">{e.title}</button>
                      </td>
                      {kind !== "day" && <td className={cell}>{fmtDay(e.start)}</td>}
                      <td className={cell}>{fmtTime(e.start)}</td>
                      <td className={cell}>{fmtTime(e.end)}</td>
                      <td className={cell}>{fmtDur((e.end - e.start) / MIN)}</td>
                      <td className={cell}>{cat(e.categoryId)}</td>
                      {extras.map((k) => (
                        <td key={k} className={`${cell} max-w-56 truncate text-muted`}>{e.extra?.find(([n]) => n === k)?.[1]}</td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>
      {count > limit && (
        <Button kind="soft" className="mt-3 w-full" onClick={() => setLimit(limit + PAGE)}>Show more ({count - limit})</Button>
      )}
      {editing && <EditModal event={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}

function Report({ kind, anchor, now }: { kind: PeriodKind; anchor: number; now: number }) {
  const { categories } = useProfile();
  const period = periodOf(kind, anchor);
  const previous = periodOf(kind, shiftPeriod(kind, anchor, -1));
  const { data, error, mutate } = useEvents(previous.start, period.end);
  if (error && !data) return <LoadError message={error.message} retry={() => mutate()} />;
  if (!data) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-96" /></div>;

  // An unfinished period only counts up to now, and is compared with the same stretch before it.
  const from = period.start;
  const to = Math.min(period.end, Math.max(now, from));
  const prevTo = to === period.end ? previous.end : Math.min(previous.end, previous.start + (to - from));
  const known = new Set(categories.map((c) => c.id));
  const events = within(data, from, to);
  if (!events.length) return <Empty>Nothing logged for this {kind}.</Empty>;

  const current = byCategory(events, from, to, known);
  const before = byCategory(data, previous.start, prevTo, known);
  const slicesOf = (m: Map<string, number>): Slice[] =>
    categories.flatMap((c) => (m.get(c.id) ? [{ id: c.id, label: c.name, color: c.color, minutes: m.get(c.id)! }] : []));
  const tracked = coveredMinutes(events, from, to);
  const elapsed = (to - from) / MIN;
  const days = Math.max(1, Math.ceil(elapsed / 1440));
  const longest = events.filter((e) => e.categoryId !== "sleep").reduce<TimeEvent | null>(
    (a, b) => (!a || minutesIn(b, from, to) > minutesIn(a, from, to) ? b : a), null);
  const changes = categories
    .map((c) => ({ c, now: current.get(c.id) ?? 0, before: before.get(c.id) ?? 0 }))
    .filter((r) => r.now || r.before);

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Tracked" value={fmtDur(tracked)} note={`${Math.round((tracked / Math.max(1, elapsed)) * 100)}% of the time`} />
        {kind === "day"
          ? <Stat label="Not logged" value={fmtDur(elapsed - tracked)} />
          : <Stat label="Daily average" value={fmtDur(tracked / days)} note={`over ${days} ${days === 1 ? "day" : "days"}`} />}
        <Stat label="Events" value={String(events.length)} />
        <Stat label="Longest event" value={longest ? fmtDur(minutesIn(longest, from, to)) : "–"} note={longest?.title ?? "Sleep not counted"} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
        <Donut title="By category" slices={slicesOf(current).sort((a, b) => b.minutes - a.minutes)} />
        <Donut title="By event" slices={titleSlices(events, from, to)} />
      </div>

      {kind !== "day" && (
        <Section title="How your time changed">
          <TrendChart
            key={from}
            columns={buckets(kind, anchor).map((b) => ({
              label: b.label,
              name: kind === "week" ? fmtDay(b.start) : kind === "month" ? `${fmtDayMonth(b.start)} – ${fmtDayMonth(b.end - MIN)}` : `${b.label}`,
              parts: slicesOf(byCategory(events, b.start, Math.min(b.end, to), known)),
            }))}
          />
        </Section>
      )}

      {before.size > 0 && (
        <Section title={`Compared with the previous ${kind}`}>
          <ul className="card divide-y divide-line px-4">
            {changes.map(({ c, now: a, before: b }) => {
              const d = Math.round(a - b);
              return (
                <li key={c.id} className="flex min-h-12 items-center gap-3 text-[15px]">
                  <Dot color={c.color} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-muted tabular-nums">{fmtDur(b)} → {fmtDur(a)}</span>
                  <span className="w-20 text-right font-semibold tabular-nums">{d ? `${d > 0 ? "+" : "−"}${fmtDur(Math.abs(d))}` : "Same"}</span>
                </li>
              );
            })}
          </ul>
          {to < period.end && <p className="mt-2 px-1 text-[13px] text-muted">Both cover the same stretch of time, up to now.</p>}
        </Section>
      )}

      {kind === "week" && categories.some((c) => c.goal) && (
        <Section title="Goals"><Goals categories={categories} minutes={current} /></Section>
      )}

      <Entries key={`${kind}-${from}`} events={events} categories={categories} kind={kind} from={from} to={to} />
    </div>
  );
}

export function StatsView() {
  const now = useNow();
  const [kind, setKind] = useState<PeriodKind>("day");
  // null follows the current period.
  const [picked, setPicked] = useState<number | null>(null);
  const anchor = picked ?? now;
  const latest = periodOf(kind, anchor).end > now;
  const move = (by: 1 | -1) => {
    const t = shiftPeriod(kind, anchor, by);
    setPicked(periodOf(kind, t).end > now ? null : t);
  };
  const arrow = "grid size-11 place-items-center rounded-full bg-card text-accent";

  return (
    <>
      <PageTitle>Stats</PageTitle>
      <div className="mb-5 space-y-3">
        <Segmented label="Period" options={KINDS} value={kind} onChange={setKind} />
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label={`Previous ${kind}`} onClick={() => move(-1)} className={arrow}><Icon name="left" className="size-5" /></button>
          <label className="relative flex min-h-11 items-center rounded-xl px-3 text-center text-[17px] font-semibold focus-within:outline-2 focus-within:outline-accent">
            {periodLabel(kind, anchor, now)}
            <input
              type="date"
              aria-label="Go to date"
              max={toDateInput(now)}
              value={toDateInput(anchor)}
              onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
              onChange={(e) => {
                const t = Date.parse(e.target.value);
                if (!Number.isNaN(t) && t <= now) setPicked(periodOf(kind, t).end > now ? null : t);
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
          <button type="button" aria-label={`Next ${kind}`} onClick={() => move(1)} disabled={latest} className={arrow}><Icon name="right" className="size-5" /></button>
        </div>
      </div>
      <Report kind={kind} anchor={anchor} now={now} />
    </>
  );
}
