"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import useSWR from "swr";
import { categoryOf } from "@/lib/categories";
import { byCategory, coveredMinutes, gaps, within } from "@/lib/stats";
import { DAY, MIN, dayStart, fmtDur, fmtLongDay, fmtTime, minutesOf, periodOf } from "@/lib/time";
import type { TimeEvent } from "@/lib/types";
import { api, useEvents, useNow, useProfile } from "./data";
import { DayDial } from "./day-dial";
import { Chip, EditModal, EventForm, type Draft } from "./event-form";
import { Goals } from "./goals";
import { RunningTimer, TimerStart, useTimer } from "./timer";
import { CategoryIcon, Empty, LoadError, PageTitle, Section, Segmented, Skeleton } from "./ui";

function Summary({ now }: { now: number }) {
  const { categories } = useProfile();
  const today = dayStart(now);
  const { data } = useEvents(today, today + DAY);
  const tracked = data ? coveredMinutes(data, today, now) : 0;
  const open = Math.max(0, minutesOf(now) - tracked);
  return (
    <div className="card rise mb-5 flex items-center gap-5 p-4 sm:gap-7 sm:p-6">
      <DayDial events={data ?? []} categories={categories} now={now} className="size-32 shrink-0 sm:size-40" />
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-muted">Tracked today</p>
        <p className="font-display text-[34px] leading-tight font-semibold tracking-tight sm:text-[44px]">{data ? fmtDur(tracked) : "–"}</p>
        <p className="mt-1 text-[15px] text-muted">{data && (open ? `${fmtDur(open)} not logged` : "Everything logged ✓")}</p>
      </div>
    </div>
  );
}

function Today({ now, onFill, onEdit }: { now: number; onFill: (d: Draft) => void; onEdit: (e: TimeEvent) => void }) {
  const { categories } = useProfile();
  const today = dayStart(now);
  const { data, error, mutate } = useEvents(today, today + DAY);
  if (error && !data) return <LoadError message={error.message} retry={() => mutate()} />;
  if (!data) return <Skeleton />;

  const items = [
    ...within(data, today, today + DAY).map((event) => ({ start: event.start, event, gap: null })),
    ...gaps(data, today, now).map((gap) => ({ start: gap.start, event: null, gap })),
  ].sort((a, b) => a.start - b.start);

  return (
    items.length ? (
        <ol className="card divide-y divide-line overflow-hidden">
          {items.map(({ event, gap }) =>
            event ? (
              <li key={event.id}>
                <button type="button" onClick={() => onEdit(event)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-fill">
                  <CategoryIcon category={categoryOf(categories, event.categoryId)} className="size-10 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-medium">{event.title}</span>
                    <span className="block truncate text-[15px] text-muted">
                      {fmtTime(event.start)} – {fmtTime(event.end)} · {categoryOf(categories, event.categoryId).name}
                    </span>
                  </span>
                  <span className="text-[15px] font-medium tabular-nums">{fmtDur((event.end - event.start) / MIN)}</span>
                </button>
              </li>
            ) : (
              <li key={`gap-${gap!.start}`}>
                <button
                  type="button"
                  onClick={() => onFill({ start: minutesOf(gap!.start), end: minutesOf(gap!.end) })}
                  className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] text-muted active:bg-fill"
                >
                  <span className="flex-1">{fmtTime(gap!.start)} – {fmtTime(gap!.end)}</span>
                  <span className="font-medium text-accent">Fill in</span>
                </button>
              </li>
            ),
          )}
        </ol>
      ) : (
        <Empty>Nothing logged yet today.</Empty>
      )
  );
}

function WeekGoals({ now }: { now: number }) {
  const { categories } = useProfile();
  const { start, end } = periodOf("week", now);
  const { data } = useEvents(start, end);
  if (!data) return <Skeleton className="h-24" />;
  return <Goals categories={categories} minutes={byCategory(data, start, now, new Set(categories.map((c) => c.id)))} />;
}

export function LogView() {
  const now = useNow();
  const { categories } = useProfile();
  const t = useTimer();
  const recent = useSWR<{ title: string; categoryId: string }[]>("/api/recent", api);
  const [draft, setDraft] = useState<{ n: number; values: Draft }>({ n: 0, values: {} });
  const [editing, setEditing] = useState<TimeEvent | null>(null);
  const [mode, setMode] = useState<"past" | "timer">("past");
  const form = useRef<HTMLDivElement>(null);

  const fill = (values: Draft) => {
    setDraft((d) => ({ n: d.n + 1, values }));
    form.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const fillGap = (values: Draft) => {
    setMode("past");
    fill(values);
  };
  const hasGoals = categories.some((c) => c.goal);

  return (
    <>
      <PageTitle sub={fmtLongDay(now)}>Log your time</PageTitle>
      <Summary now={now} />
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="space-y-4">
          {t.timer ? (
            <RunningTimer t={t} />
          ) : (
            <Segmented label="How to log" options={[["past", "Add event"], ["timer", "Start timer"]] as const} value={mode} onChange={setMode} />
          )}
          {!!recent.data?.length && (
            <div role="group" aria-label="Frequent events" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0 [&>*]:shrink-0">
              {recent.data.map((r) => (
                <Chip key={r.title} color={categoryOf(categories, r.categoryId).color} onClick={() => fill({ ...draft.values, ...r })}>
                  {r.title}
                </Chip>
              ))}
            </div>
          )}
          <div ref={form} className="scroll-mt-4">
            {mode === "timer" && !t.timer ? (
              <TimerStart key={draft.n} t={t} draft={draft.values} />
            ) : (
              <EventForm key={draft.n} draft={draft.values} />
            )}
          </div>
        </div>
        <div className="space-y-7">
          <Section title="Today">
            <Today now={now} onFill={fillGap} onEdit={setEditing} />
          </Section>
          <Section
            title="Weekly goals"
            action={<Link href="/profile" className="py-2 text-[15px] font-medium text-accent">{hasGoals ? "Edit" : "Set a goal"}</Link>}
          >
            {hasGoals ? <WeekGoals now={now} /> : <Empty>Choose how many hours a week you want to spend on a category.</Empty>}
          </Section>
        </div>
      </div>
      {editing && <EditModal event={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
