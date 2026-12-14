"use client";

import { useState } from "react";
import { NAP, SLEEP } from "@/lib/categories";
import { restDays, sleepSummary, type Night, type RestDay } from "@/lib/stats";
import { DAY, MIN, dayStart, fmtClock, fmtDay, fmtDayNumber, fmtDur, fmtTime, fmtWeekday, minutesOf } from "@/lib/time";
import type { TimeEvent } from "@/lib/types";
import { useEvents, useNow, useProfile } from "./data";
import { EditModal, EventForm, EventRow } from "./event-form";
import { RunningTimer, useTimer } from "./timer";
import { Button, Dot, Empty, Icon, LoadError, Modal, PageTitle, Ring, Section, Segmented, Skeleton, Stat } from "./ui";

const HOUR = 60 * MIN;
type NightDay = RestDay & { night: Night };

const percentOf = (minutes: number, target: number) => Math.round((minutes / target) * 100);

function LastNight({ night, target }: { night: Night | null; target: number }) {
  const percent = night ? percentOf(night.asleep, target) : 0;
  return (
    <div className="night rise mb-5 flex items-center gap-5 p-5 sm:gap-8 sm:p-7">
      <Ring value={percent} color="#fff" track="#ffffff2e" className="size-32 sm:size-40" width={9}>
        {night ? (
          <span>
            <span className="block font-display text-[32px] leading-none font-semibold tracking-tight sm:text-[40px]">{percent}%</span>
            <span className="text-[13px] text-white/85">of target</span>
          </span>
        ) : (
          <Icon name="moon" className="size-10" />
        )}
      </Ring>
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-white/85">Last night</p>
        {night ? (
          <>
            <p className="font-display text-[34px] leading-tight font-semibold tracking-tight sm:text-[44px]">{fmtDur(night.asleep)}</p>
            <p className="mt-1 text-[15px] text-white/85 tabular-nums">{fmtTime(night.bed)} – {fmtTime(night.wake)}</p>
            <p className="text-[15px] text-white/85">
              {night.asleep >= target ? "Target reached ✓" : `${fmtDur(target - night.asleep)} under target`}
            </p>
          </>
        ) : (
          <p className="mt-1 text-[19px] leading-snug font-semibold">Not logged yet</p>
        )}
      </div>
    </div>
  );
}

const DayLabels = ({ days }: { days: number[] }) => (
  <div className="mt-2 flex pl-12 text-center text-[12px] text-muted" aria-hidden>
    {days.map((d, i) => (
      <span key={d} className="flex-1 whitespace-nowrap">
        {days.length <= 7 ? fmtWeekday(d) : (days.length - 1 - i) % 7 === 0 ? fmtDayNumber(d) : ""}
      </span>
    ))}
  </div>
);

/** One bar per night, from falling asleep to waking up. Midnight is just a line. */
function NightChart({ list, days, target }: { list: NightDay[]; days: number[]; target: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const byDay = new Map(list.map((n) => [n.day, n]));
  const top = Math.min(...list.map((n) => Math.floor((n.night.bed - n.day) / HOUR)));
  const span = Math.max(4, Math.max(...list.map((n) => Math.ceil((n.night.wake - n.day) / HOUR))) - top);
  const pos = (t: number, day: number) => (((t - day) / HOUR - top) / span) * 100;
  const step = span > 16 ? 4 : 2;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => top + i * step);
  const shown = byDay.get(picked ?? -1) ?? list.at(-1)!;

  return (
    <figure className="card p-4 sm:p-5" aria-label="When you slept">
      <figcaption className="flex items-end justify-between gap-3">
        <span>
          <span className="block text-[15px] text-muted">{fmtDay(shown.day)}, {fmtTime(shown.night.bed)} – {fmtTime(shown.night.wake)}</span>
          <span className="font-display text-[28px] leading-tight font-semibold tracking-tight">{fmtDur(shown.night.asleep)}</span>
        </span>
        <span className="pb-0.5 text-right text-[15px] text-muted">
          <span className="font-display text-[22px] font-semibold text-ink">{percentOf(shown.night.asleep, target)}%</span> of target
        </span>
      </figcaption>
      <div className="mt-6 flex h-60 gap-2">
        <div className="relative w-10 text-right text-[12px] text-muted tabular-nums" aria-hidden>
          {ticks.map((h) => (
            <span key={h} className="absolute right-0 -translate-y-1/2" style={{ top: `${((h - top) / span) * 100}%` }}>{fmtClock(h * 60)}</span>
          ))}
        </div>
        <div className="relative flex flex-1">
          {ticks.map((h) => (
            <div key={h} className="absolute inset-x-0 border-t border-line" style={{ top: `${((h - top) / span) * 100}%` }} />
          ))}
          {days.map((d) => {
            const n = byDay.get(d);
            return (
              <button
                key={d}
                type="button"
                disabled={!n}
                aria-pressed={n === shown}
                aria-label={n ? `${fmtDay(d)}: ${fmtDur(n.night.asleep)}, ${percentOf(n.night.asleep, target)}% of target` : `${fmtDay(d)}: not logged`}
                onClick={() => setPicked(d)}
                onPointerEnter={(e) => e.pointerType === "mouse" && n && setPicked(d)}
                className={`relative flex-1 rounded-xl disabled:opacity-100 ${n === shown ? "bg-fill" : ""}`}
              >
                {n && (
                  <span
                    className="absolute left-1/2 w-3/5 max-w-5 -translate-x-1/2 rounded-full"
                    style={{ top: `${pos(n.night.bed, d)}%`, height: `${pos(n.night.wake, d) - pos(n.night.bed, d)}%`, background: "var(--c-violet)" }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <DayLabels days={days} />
    </figure>
  );
}

type View = "all" | typeof SLEEP | typeof NAP;

/** Minutes slept per day: night and naps stacked, or the naps alone. */
function HoursChart({ list, days, napsOnly = false }: { list: RestDay[]; days: number[]; napsOnly?: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const byDay = new Map(list.map((n) => [n.day, n]));
  const nightOf = (n: RestDay) => (napsOnly ? 0 : (n.night?.asleep ?? 0));
  const total = (n: RestDay) => nightOf(n) + n.naps;
  const shown = byDay.get(picked ?? -1) ?? list.at(-1)!;
  const peak = Math.max(...list.map(total));
  const step = [5, 10, 15, 30, 60, 120, 180, 240].find((s) => s * 4 >= peak) ?? 360;
  const top = step * 4;
  const lines = [0, 1, 2, 3, 4].map((i) => i * step);

  return (
    <figure className="card p-4 sm:p-5" aria-label={napsOnly ? "Naps per day" : "Night sleep and naps per day"}>
      <figcaption>
        <span className="block text-[15px] text-muted">{fmtDay(shown.day)}{napsOnly ? "" : ", night + naps"}</span>
        <span className="font-display text-[28px] leading-tight font-semibold tracking-tight">{fmtDur(total(shown))}</span>
      </figcaption>
      {!napsOnly && (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
          <li className="flex items-center gap-2"><Dot color="violet" />Night <span className="text-muted">{shown.night ? fmtDur(shown.night.asleep) : "–"}</span></li>
          <li className="flex items-center gap-2"><Dot color="lilac" />Naps <span className="text-muted">{shown.naps ? fmtDur(shown.naps) : "–"}</span></li>
        </ul>
      )}
      <div className="mt-6 flex h-52 gap-2">
        <div className="relative w-10 text-right text-[12px] whitespace-nowrap text-muted tabular-nums" aria-hidden>
          {lines.map((m) => (
            <span key={m} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(m / top) * 100}%` }}>{m ? fmtDur(m) : "0"}</span>
          ))}
        </div>
        <div className="relative flex flex-1">
          {lines.map((m) => (
            <div key={m} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(m / top) * 100}%` }} />
          ))}
          {days.map((d) => {
            const n = byDay.get(d);
            const night = n ? nightOf(n) : 0;
            const bar = (minutes: number) => `calc(${(minutes / top) * 100}% - 1px)`;
            return (
              <button
                key={d}
                type="button"
                disabled={!n}
                aria-pressed={n === shown}
                aria-label={n ? `${fmtDay(d)}: ${fmtDur(total(n))}${napsOnly ? "" : `, of which naps ${fmtDur(n.naps)}`}` : `${fmtDay(d)}: not logged`}
                onClick={() => setPicked(d)}
                onPointerEnter={(e) => e.pointerType === "mouse" && n && setPicked(d)}
                className={`relative flex flex-1 flex-col-reverse items-center gap-0.5 rounded-t-xl disabled:opacity-100 ${n === shown ? "bg-fill" : ""}`}
              >
                {night > 0 && <span className={`w-3/5 max-w-5 shrink-0 ${n!.naps ? "" : "rounded-t-[4px]"}`} style={{ height: bar(night), background: "var(--c-violet)" }} />}
                {!!n?.naps && <span className="w-3/5 max-w-5 shrink-0 rounded-t-[4px]" style={{ height: bar(n.naps), background: "var(--c-lilac)" }} />}
              </button>
            );
          })}
        </div>
      </div>
      <DayLabels days={days} />
    </figure>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const sumOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function AllStats({ list, days }: { list: RestDay[]; days: number[] }) {
  const nights = list.filter((d) => d.night);
  const night = sumOf(nights.map((d) => d.night!.asleep));
  const naps = sumOf(list.map((d) => d.naps));
  const share = (m: number) => `${Math.round((m / (night + naps)) * 100)}% of all sleep`;
  return (
    <>
      <HoursChart list={list} days={days} />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total sleep" value={fmtDur(night + naps)} note={`over ${plural(list.length, "day")}`} />
        {/* A day with only a nap would pull the average down, as its night is simply missing. */}
        <Stat label="Average per day" value={nights.length ? fmtDur(sumOf(nights.map((d) => d.night!.asleep + d.naps)) / nights.length) : "–"} note="Days with a logged night" />
        <Stat label="Night" value={fmtDur(night)} note={share(night)} />
        <Stat label="Naps" value={fmtDur(naps)} note={share(naps)} />
      </div>
    </>
  );
}

function NightStats({ list, days, target }: { list: RestDay[]; days: number[]; target: number }) {
  const nights = list.filter((d): d is NightDay => d.night !== null);
  const sum = sleepSummary(nights.map((d) => d.night), target);
  if (!sum) return <Empty>No nights logged in this period.</Empty>;
  return (
    <>
      <NightChart list={nights} days={days} target={target} />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Average night" value={fmtDur(sum.asleep)} note={`${percentOf(sum.asleep, target)}% of ${fmtDur(target)} target`} />
        <Stat label={sum.debt > 0 ? "Sleep debt" : "Above target"} value={fmtDur(Math.abs(sum.debt))} note={`over ${plural(nights.length, "night")}`} />
        <Stat label="Average bedtime" value={fmtClock(sum.bedtime)} note={nights.length > 1 ? `Varies by ${fmtDur(sum.spread)}` : undefined} />
        <Stat label="Average wake-up" value={fmtClock(sum.wake)} note={`Be asleep by ${fmtClock(sum.wake - target)}`} />
      </div>
    </>
  );
}

function NapStats({ list, days }: { list: RestDay[]; days: number[] }) {
  const napped = list.filter((d) => d.naps);
  if (!napped.length) return <Empty>No naps logged in this period.</Empty>;
  const total = sumOf(napped.map((d) => d.naps));
  const longest = napped.reduce((a, b) => (b.naps > a.naps ? b : a));
  return (
    <>
      <HoursChart list={napped} days={days} napsOnly />
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total naps" value={fmtDur(total)} />
        <Stat label="Average nap" value={fmtDur(total / napped.length)} note="Per day with a nap" />
        <Stat label="Days with a nap" value={`${napped.length} of ${days.length}`} />
        <Stat label="Most in a day" value={fmtDur(longest.naps)} note={fmtDay(longest.day)} />
      </div>
    </>
  );
}

function Report({ view, list, days, target }: { view: View; list: RestDay[]; days: number[]; target: number }) {
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [editing, setEditing] = useState<TimeEvent | null>(null);
  // Looked up by day, so the dialog closes by itself when its last entry is deleted.
  const opened = list.find((d) => d.day === openDay);

  return (
    <div className="space-y-7">
      <div className="space-y-3">
        {view === "all" && <AllStats list={list} days={days} />}
        {view === SLEEP && <NightStats list={list} days={days} target={target} />}
        {view === NAP && <NapStats list={list} days={days} />}
      </div>
      <Section title="Day by day">
        <ul className="card divide-y divide-line overflow-hidden">
          {[...list].reverse().map((d) => (
            <li key={d.day}>
              <button type="button" onClick={() => setOpenDay(d.day)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left active:bg-fill">
              <Ring value={d.night ? percentOf(d.night.asleep, target) : 0} color="var(--c-violet)" className="size-11" width={11}>
                <span className="font-display text-[11px] font-semibold">{d.night ? `${percentOf(d.night.asleep, target)}%` : "–"}</span>
              </Ring>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-medium">{fmtDay(d.day)}</span>
                <span className="block text-[15px] text-muted tabular-nums">{d.night ? `${fmtTime(d.night.bed)} – ${fmtTime(d.night.wake)}` : "No night logged"}</span>
              </span>
              <span className="text-right">
                <span className="block font-display text-[17px] font-semibold">{d.night ? fmtDur(d.night.asleep) : "–"}</span>
                {d.naps > 0 && <span className="block text-[13px] text-muted">+{fmtDur(d.naps)} nap</span>}
              </span>
              <Icon name="right" className="size-4 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      </Section>
      {opened && !editing && (
        <Modal title={fmtDay(opened.day)} onClose={() => setOpenDay(null)}>
          <ul className="card divide-y divide-line overflow-hidden">
            {opened.events.map((e) => (
              <li key={e.id}><EventRow event={e} onEdit={setEditing} /></li>
            ))}
          </ul>
        </Modal>
      )}
      {editing && <EditModal event={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function SleepView() {
  const now = useNow();
  const { sleepTarget } = useProfile();
  const t = useTimer();
  const [range, setRange] = useState<"7" | "30">("7");
  const [view, setView] = useState<View>("all");
  const [kind, setKind] = useState<typeof SLEEP | typeof NAP>(SLEEP);
  const today = dayStart(now);
  const days = Array.from({ length: Number(range) }, (_, i) => today - (Number(range) - 1 - i) * DAY);
  // One extra day on each side catches nights that start before or end after the range.
  const { data, error, mutate } = useEvents(days[0] - DAY, today + DAY);

  const all = data ? restDays(data) : [];
  const list = all.filter((d) => d.day >= days[0] && d.day <= today);
  const last = all.findLast((d) => d.night)?.night;

  return (
    <>
      <PageTitle>Sleep</PageTitle>
      {data && <LastNight night={list.find((d) => d.day === today)?.night ?? null} target={sleepTarget} />}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="space-y-3">
          <h2 className="px-1 text-[22px] font-bold tracking-tight">Statistics</h2>
          <Segmented label="What to show" options={[["all", "All"], [SLEEP, "Night"], [NAP, "Nap"]] as const} value={view} onChange={setView} />
          <Segmented label="Range" options={[["7", "7 days"], ["30", "30 days"]] as const} value={range} onChange={setRange} />
          {error && !data ? (
            <LoadError message={error.message} retry={() => mutate()} />
          ) : !data ? (
            <Skeleton className="h-96" />
          ) : list.length ? (
            <Report key={range} view={view} list={list} days={days} target={sleepTarget} />
          ) : (
            <Empty>No sleep logged in this period.</Empty>
          )}
        </div>
        <div className="space-y-4 max-lg:order-first">
          {t.timer && <RunningTimer t={t} />}
          <Segmented label="Kind of sleep" options={[[SLEEP, "Night"], [NAP, "Nap"]] as const} value={kind} onChange={setKind} />
          {!t.timer && (
            <Button
              kind="soft"
              className="w-full"
              disabled={t.busy}
              onClick={() => t.start({ title: kind === NAP ? "Nap" : "Sleep", categoryId: kind })}
            >
              <Icon name={kind === NAP ? "zzz" : "moon"} className="size-5" />
              {kind === NAP ? "Start a nap now" : "Going to sleep now"}
            </Button>
          )}
          {data || error ? (
            <EventForm
              key={`${kind}-${last ? "filled" : "empty"}`}
              only={kind}
              draft={kind === NAP ? {} : { start: last ? minutesOf(last.bed) : 1380, end: last ? minutesOf(last.wake) : 420 }}
            />
          ) : (
            <Skeleton />
          )}
        </div>
      </div>
    </>
  );
}
