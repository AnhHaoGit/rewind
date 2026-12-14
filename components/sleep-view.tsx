"use client";

import { useState } from "react";
import { SLEEP } from "@/lib/categories";
import { nights, sleepSummary, type Night } from "@/lib/stats";
import { DAY, MIN, dayStart, fmtClock, fmtDay, fmtDayNumber, fmtDur, fmtTime, fmtWeekday, minutesOf } from "@/lib/time";
import { useEvents, useNow, useProfile } from "./data";
import { EventForm } from "./event-form";
import { RunningTimer, useTimer } from "./log-view";
import { Button, Empty, Icon, LoadError, PageTitle, Section, Segmented, Skeleton, Stat } from "./ui";

const HOUR = 60 * MIN;

/** One bar per night, from falling asleep to waking up. Midnight is just a line. */
function SleepChart({ list, first, count }: { list: Night[]; first: number; count: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const days = Array.from({ length: count }, (_, i) => first + i * DAY);
  const byDay = new Map(list.map((n) => [n.day, n]));
  const top = Math.min(...list.map((n) => Math.floor((n.bed - n.day) / HOUR)));
  const span = Math.max(4, Math.max(...list.map((n) => Math.ceil((n.wake - n.day) / HOUR))) - top);
  const pos = (t: number, day: number) => (((t - day) / HOUR - top) / span) * 100;
  const step = span > 16 ? 4 : 2;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => top + i * step);
  const night = byDay.get(picked ?? -1) ?? list.at(-1)!;

  return (
    <figure className="card p-4 sm:p-5" aria-label="When you slept">
      <figcaption>
        <p className="text-[15px] text-muted">{fmtDay(night.day)}</p>
        <p className="text-[22px] font-semibold tracking-tight">
          {fmtDur(night.asleep)}{" "}
          <span className="text-[17px] font-normal text-muted">{fmtTime(night.bed)} – {fmtTime(night.wake)}</span>
        </p>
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
                aria-pressed={n === night}
                aria-label={n ? `${fmtDay(d)}: ${fmtDur(n.asleep)}, ${fmtTime(n.bed)} to ${fmtTime(n.wake)}` : `${fmtDay(d)}: not logged`}
                onClick={() => setPicked(d)}
                onPointerEnter={(e) => e.pointerType === "mouse" && n && setPicked(d)}
                className={`relative flex-1 rounded-lg disabled:opacity-100 ${n === night ? "bg-fill" : ""}`}
              >
                {n && (
                  <span
                    className="absolute left-1/2 w-3/5 max-w-5 -translate-x-1/2 rounded-full"
                    style={{ top: `${pos(n.bed, d)}%`, height: `${pos(n.wake, d) - pos(n.bed, d)}%`, background: "var(--c-violet)" }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex pl-12 text-center text-[12px] text-muted" aria-hidden>
        {days.map((d, i) => (
          <span key={d} className="flex-1 whitespace-nowrap">
            {count <= 7 ? fmtWeekday(d) : (count - 1 - i) % 7 === 0 ? fmtDayNumber(d) : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function SleepView() {
  const now = useNow();
  const { sleepTarget } = useProfile();
  const t = useTimer();
  const [range, setRange] = useState<"7" | "30">("7");
  const count = Number(range);
  const today = dayStart(now);
  const first = today - (count - 1) * DAY;
  // One extra day on each side catches nights that start before or end after the range.
  const { data, error, mutate } = useEvents(first - DAY, today + DAY);

  const all = data ? nights(data) : [];
  const list = all.filter((n) => n.day >= first && n.day <= today);
  const last = all.at(-1);
  const sum = sleepSummary(list, sleepTarget);
  const lastNight = list.find((n) => n.day === today);

  return (
    <>
      <PageTitle sub={lastNight ? `Last night: ${fmtDur(lastNight.asleep)}` : "Last night isn't logged yet"}>Sleep</PageTitle>
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="space-y-4">
          <Segmented label="Range" options={[["7", "7 nights"], ["30", "30 nights"]] as const} value={range} onChange={setRange} />
          {error && !data ? (
            <LoadError message={error.message} retry={() => mutate()} />
          ) : !data ? (
            <Skeleton className="h-96" />
          ) : sum ? (
            <>
              <SleepChart key={range} list={list} first={first} count={count} />
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Average sleep" value={fmtDur(sum.asleep)} note={`Target ${fmtDur(sleepTarget)}`} />
                <Stat
                  label={sum.debt > 0 ? "Sleep debt" : "Above target"}
                  value={fmtDur(Math.abs(sum.debt))}
                  note={`over ${list.length} logged ${list.length === 1 ? "night" : "nights"}`}
                />
                <Stat label="Average bedtime" value={fmtClock(sum.bedtime)} note={list.length > 1 ? `Varies by ${fmtDur(sum.spread)}` : undefined} />
                <Stat label="Average wake-up" value={fmtClock(sum.wake)} note={`For ${fmtDur(sleepTarget)}, be asleep by ${fmtClock(sum.wake - sleepTarget)}`} />
              </div>
              <Section title="Nights" className="pt-3">
                <ul className="card divide-y divide-line px-4">
                  {[...list].reverse().map((n) => (
                    <li key={n.day} className="flex min-h-13 items-center justify-between gap-3 text-[15px]">
                      <span className="font-medium">{fmtDay(n.day)}</span>
                      <span className="flex-1 text-right text-muted tabular-nums">{fmtTime(n.bed)} – {fmtTime(n.wake)}</span>
                      <span className="text-right font-semibold tabular-nums">
                        {fmtDur(n.asleep)}
                        {n.naps > 0 && <span className="block text-[13px] font-normal text-muted">+{fmtDur(n.naps)} nap</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
            </>
          ) : (
            <Empty>No sleep logged in this period.</Empty>
          )}
        </div>
        <div className="max-lg:order-first">
          {t.timer ? (
            <RunningTimer t={t} />
          ) : (
            <Button kind="soft" className="w-full" disabled={t.busy} onClick={t.start({ title: "Sleep", categoryId: SLEEP })}>
              <Icon name="moon" className="size-5" />
              Going to sleep now
            </Button>
          )}
          <Section title="Log a night" className="mt-6">
            {data || error ? (
              <EventForm
                key={last ? "filled" : "empty"}
                sleepOnly
                draft={{ start: last ? minutesOf(last.bed) : 1380, end: last ? minutesOf(last.wake) : 420 }}
              />
            ) : (
              <Skeleton />
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
