"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import useSWR from "swr";
import { SLEEP, categoryOf, colorVar } from "@/lib/categories";
import { byCategory, coveredMinutes, gaps, within } from "@/lib/stats";
import { DAY, MIN, dayStart, fmtDur, fmtLongDay, fmtTime, minutesOf, periodOf } from "@/lib/time";
import type { TimeEvent, Timer } from "@/lib/types";
import { api, useActions, useEvents, useNow, useProfile, useToast } from "./data";
import { Chip, EditModal, EventForm, useSaveEvent, type Draft } from "./event-form";
import { Goals } from "./goals";
import { Button, Dot, Empty, Icon, LoadError, PageTitle, Section, Skeleton } from "./ui";

/** Shared by the Log and Sleep pages. The timer lives in the database, so it works across devices. */
export function useTimer() {
  const now = useNow();
  const { timer } = useProfile();
  const { updateProfile } = useActions();
  const save = useSaveEvent();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = (job: () => Promise<unknown>) => async () => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  return {
    timer,
    busy,
    elapsed: timer ? Math.max(0, (now - timer.start) / MIN) : 0,
    start: (t: Omit<Timer, "start">) => run(() => updateProfile({ timer: { ...t, start: now } })),
    stop: run(async () => {
      if (!timer) return;
      await save({
        title: timer.title,
        categoryId: timer.categoryId,
        start: timer.start,
        end: Math.max(now, timer.start + MIN),
        source: "timer",
      });
      await updateProfile({ timer: null });
    }),
    discard: run(async () => {
      if (confirm("Stop the timer without saving?")) await updateProfile({ timer: null });
    }),
  };
}

export function RunningTimer({ t }: { t: ReturnType<typeof useTimer> }) {
  const { categories } = useProfile();
  if (!t.timer) return null;
  return (
    <div className="card flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[15px] text-muted">
          <Dot color={categoryOf(categories, t.timer.categoryId).color} />
          <span className="truncate">{t.timer.title} · since {fmtTime(t.timer.start)}</span>
        </p>
        <p className="text-[34px] leading-tight font-semibold tracking-tight tabular-nums">{fmtDur(t.elapsed)}</p>
      </div>
      <Button kind="soft" onClick={t.discard} disabled={t.busy}>Discard</Button>
      <Button onClick={t.stop} disabled={t.busy}>
        <Icon name="stop" className="size-5" />
        {t.timer.categoryId === SLEEP ? "I'm awake" : "Stop"}
      </Button>
    </div>
  );
}

function TimerStart({ t }: { t: ReturnType<typeof useTimer> }) {
  const [title, setTitle] = useState("");
  const toast = useToast();
  return (
    <form
      className="card flex items-center gap-2 p-2 pl-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return toast("What are you starting?", true);
        t.start({ title: title.trim(), categoryId: "" })();
        setTitle("");
      }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        aria-label="Name of the event you are starting"
        placeholder="Starting something now?"
        className="h-11 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
      />
      <Button type="submit" className="min-h-11 px-4" disabled={t.busy}>
        <Icon name="play" className="size-5" />
        Start
      </Button>
    </form>
  );
}

function Today({ now, onFill, onEdit }: { now: number; onFill: (d: Draft) => void; onEdit: (e: TimeEvent) => void }) {
  const { categories } = useProfile();
  const today = dayStart(now);
  const { data, error, mutate } = useEvents(today, today + DAY);
  if (error && !data) return <LoadError message={error.message} retry={() => mutate()} />;
  if (!data) return <Skeleton />;

  const tracked = coveredMinutes(data, today, now);
  const items = [
    ...within(data, today, today + DAY).map((event) => ({ start: event.start, event, gap: null })),
    ...gaps(data, today, now).map((gap) => ({ start: gap.start, event: null, gap })),
  ].sort((a, b) => a.start - b.start);

  return (
    <>
      <p className="mb-3 px-1 text-[15px] text-muted">
        {fmtDur(tracked)} tracked, {fmtDur(Math.max(0, minutesOf(now) - tracked))} not logged
      </p>
      {items.length ? (
        <ol className="card divide-y divide-line overflow-hidden">
          {items.map(({ event, gap }) =>
            event ? (
              <li key={event.id}>
                <button type="button" onClick={() => onEdit(event)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-fill">
                  <span className="w-1 self-stretch rounded-full" style={{ background: colorVar(categoryOf(categories, event.categoryId).color) }} />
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
                  <span className="flex-1">{fmtTime(gap!.start)} – {fmtTime(gap!.end)} not logged</span>
                  <span className="font-medium text-accent">Fill in</span>
                </button>
              </li>
            ),
          )}
        </ol>
      ) : (
        <Empty>Nothing logged yet today.</Empty>
      )}
    </>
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
  const form = useRef<HTMLDivElement>(null);

  const fill = (values: Draft) => {
    setDraft((d) => ({ n: d.n + 1, values }));
    form.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const hasGoals = categories.some((c) => c.goal);

  return (
    <>
      <PageTitle sub={fmtLongDay(now)}>Log your time</PageTitle>
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="space-y-4">
          {t.timer ? <RunningTimer t={t} /> : <TimerStart t={t} />}
          {!!recent.data?.length && (
            <div role="group" aria-label="Frequent events" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0 [&>*]:shrink-0">
              {recent.data.map((r) => (
                <Chip key={r.title} color={categoryOf(categories, r.categoryId).color} onClick={() => fill({ ...draft.values, ...r })}>
                  {r.title}
                </Chip>
              ))}
            </div>
          )}
          <div ref={form} className="scroll-mt-4">
            <EventForm key={draft.n} draft={draft.values} />
          </div>
        </div>
        <div className="space-y-7">
          <Section title="Today">
            <Today now={now} onFill={fill} onEdit={setEditing} />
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
