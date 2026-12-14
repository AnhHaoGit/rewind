"use client";

import { useState, useSyncExternalStore } from "react";
import { categoryOf, colorVar, isRest } from "@/lib/categories";
import { MIN, fmtTime, nowExact, nowWall } from "@/lib/time";
import type { Timer } from "@/lib/types";
import { useActions, useProfile, useToast } from "./data";
import { CategoryPicker, useSaveEvent } from "./event-form";
import { Button, CategoryIcon, Icon } from "./ui";

/** The timer lives in the database, so it can be started on one device and stopped on another. */
export function useTimer() {
  const { timer } = useProfile();
  const { updateProfile } = useActions();
  const save = useSaveEvent();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>) => {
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
    start: (t: Omit<Timer, "start">) =>
      run(() => updateProfile({ timer: { ...t, start: Math.floor(nowExact() / 1000) * 1000 } })),
    stop: () =>
      run(async () => {
        if (!timer) return;
        const start = Math.floor(timer.start / MIN) * MIN;
        await save({
          title: timer.title,
          categoryId: timer.categoryId,
          start,
          end: Math.max(nowWall(), start + MIN),
          source: "timer",
        });
        await updateProfile({ timer: null });
      }),
    discard: () =>
      run(async () => {
        if (confirm("Stop the timer without saving?")) await updateProfile({ timer: null });
      }),
  };
}

const everySecond = (l: () => void) => {
  const t = setInterval(l, 1000);
  return () => clearInterval(t);
};
const second = () => Math.floor(nowExact() / 1000);

function Elapsed({ since }: { since: number }) {
  const s = Math.max(0, useSyncExternalStore(everySecond, second, second) - Math.floor(since / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="font-display text-[60px] leading-none font-semibold tracking-tight tabular-nums">
      {s >= 3600 && `${Math.floor(s / 3600)}:`}
      {pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}
    </p>
  );
}

export function RunningTimer({ t }: { t: ReturnType<typeof useTimer> }) {
  const { categories } = useProfile();
  if (!t.timer) return null;
  const category = categoryOf(categories, t.timer.categoryId);
  const hue = colorVar(t.timer.categoryId ? category.color : "blue");
  return (
    <div
      className="card rise flex flex-col items-center gap-5 px-5 py-7 text-center"
      style={{ background: `radial-gradient(90% 90% at 50% 0%, color-mix(in oklab, ${hue} 26%, var(--card)), var(--card))` }}
    >
      <div className="flex max-w-full items-center gap-3">
        {t.timer.categoryId && <CategoryIcon category={category} />}
        <div className="min-w-0 text-left">
          <p className="truncate text-[17px] leading-snug font-semibold">{t.timer.title}</p>
          <p className="text-[15px] leading-snug text-muted">
            {t.timer.categoryId && category.name !== t.timer.title ? `${category.name} · since` : "Since"} {fmtTime(t.timer.start)}
          </p>
        </div>
      </div>
      <Elapsed since={t.timer.start} />
      <div className="flex w-full max-w-sm gap-3">
        <Button kind="soft" className="flex-1" onClick={t.discard} disabled={t.busy}>Discard</Button>
        <Button className="flex-1" onClick={t.stop} disabled={t.busy}>
          <Icon name="stop" className="size-5" />
          {isRest(t.timer.categoryId) ? "I'm awake" : "Stop"}
        </Button>
      </div>
    </div>
  );
}

export function TimerStart({ t, draft }: { t: ReturnType<typeof useTimer>; draft: { title?: string; categoryId?: string } }) {
  const { categories } = useProfile();
  const [title, setTitle] = useState(draft.title ?? "");
  const [categoryId, setCategoryId] = useState(draft.categoryId ?? "");
  const toast = useToast();
  // With a category chosen, the name is optional.
  const fallback = categoryId ? categoryOf(categories, categoryId).name : "";
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const name = title.trim() || fallback;
        if (!name) return toast("Enter a name or choose a category.", true);
        t.start({ title: name, categoryId });
      }}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        aria-label="Event name"
        placeholder={fallback || "What are you starting?"}
        enterKeyHint="done"
        className="card h-15 w-full px-4 text-[19px] font-medium placeholder:font-normal placeholder:text-muted"
      />
      <CategoryPicker oneRow value={categoryId} onChange={setCategoryId} />
      <Button type="submit" className="w-full" disabled={t.busy}>
        <Icon name="play" className="size-5" />
        Start timer
      </Button>
    </form>
  );
}
