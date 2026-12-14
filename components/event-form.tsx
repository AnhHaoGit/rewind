"use client";

import { useState } from "react";
import { NAP, SLEEP, categoryOf, colorVar } from "@/lib/categories";
import { DAY, MIN, dayStart, fmtClock, fmtDate, fmtDay, fmtDur, fmtTime, minutesOf, resolveAuto, resolveRange } from "@/lib/time";
import type { TimeEvent } from "@/lib/types";
import { Calendar } from "./calendar";
import { api, useActions, useEvents, useNow, useProfile, useToast } from "./data";
import { TimeWheel } from "./time-wheel";
import { Button, CategoryIcon, Dot, Icon, Modal } from "./ui";

export type Draft = {
  title?: string;
  categoryId?: string;
  /** Fixed day; leave out to follow today's date. */
  day?: number;
  start?: number;
  end?: number;
};

/** Saves at once, then lets the AI fix spelling and category in the background. */
export function useSaveEvent() {
  const { refresh } = useActions();
  const toast = useToast();
  return async (input: { title: string; start: number; end: number; categoryId: string; source?: "timer" }) => {
    const saved = await api<{ event: TimeEvent; polish: boolean; autoCategory: boolean }>("/api/events", "POST", input);
    refresh();
    toast("Saved");
    if (saved.polish)
      api(`/api/events/${saved.event.id}/polish`, "POST", { autoCategory: saved.autoCategory })
        .then(refresh)
        .catch(() => {});
    return saved.event;
  };
}

/** Asks first, then removes the event from the database, so no statistic counts it any more. */
export function useDeleteEvent() {
  const { refresh } = useActions();
  const toast = useToast();
  return async (event: TimeEvent): Promise<boolean> => {
    const when = `${fmtDay(event.start)}, ${fmtTime(event.start)} – ${fmtTime(event.end)}`;
    if (!confirm(`Delete "${event.title}" (${when})? This can't be undone.`)) return false;
    try {
      await api(`/api/events/${event.id}`, "DELETE");
      await refresh();
      toast("Event deleted");
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };
}

export function DeleteButton({ event }: { event: TimeEvent }) {
  const deleteEvent = useDeleteEvent();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Delete ${event.title}`}
      disabled={busy}
      onClick={async (e) => {
        e.stopPropagation();
        setBusy(true);
        await deleteEvent(event);
        setBusy(false);
      }}
      className="grid size-11 shrink-0 place-items-center rounded-full text-danger active:bg-fill"
    >
      <Icon name="trash" className="size-5" />
    </button>
  );
}

export function EditButton({ event, onEdit }: { event: TimeEvent; onEdit: (e: TimeEvent) => void }) {
  return (
    <button
      type="button"
      aria-label={`Edit ${event.title}`}
      onClick={(e) => {
        e.stopPropagation();
        onEdit(event);
      }}
      className="grid size-11 shrink-0 place-items-center rounded-full text-accent active:bg-fill"
    >
      <Icon name="pencil" className="size-5" />
    </button>
  );
}

/** One event in a list, with buttons to edit and delete it. Tapping the row also edits. */
export function EventRow({ event, onEdit }: { event: TimeEvent; onEdit: (e: TimeEvent) => void }) {
  const { categories } = useProfile();
  const category = categoryOf(categories, event.categoryId);
  return (
    <div className="flex items-center pr-1.5">
      <button type="button" onClick={() => onEdit(event)} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pr-1 pl-4 text-left active:bg-fill">
        <CategoryIcon category={category} className="size-10 rounded-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-medium">{event.title}</span>
          <span className="block text-[15px] text-muted tabular-nums">
            {fmtTime(event.start)} – {fmtTime(event.end)} · <span className="font-medium whitespace-nowrap text-ink">{fmtDur((event.end - event.start) / MIN)}</span>
          </span>
          <span className="block truncate text-[15px] text-muted">{category.name}</span>
        </span>
      </button>
      <EditButton event={event} onEdit={onEdit} />
      <DeleteButton event={event} />
    </div>
  );
}

export function EventForm({
  event,
  draft = {},
  only,
  onDone,
}: {
  event?: TimeEvent;
  draft?: Draft;
  /** Locks the category, as on the Sleep page. */
  only?: typeof SLEEP | typeof NAP;
  onDone?: () => void;
}) {
  const now = useNow();
    const { refresh } = useActions();
  const save = useSaveEvent();
  const deleteEvent = useDeleteEvent();
  const toast = useToast();

  const wasSleep = event?.categoryId === SLEEP;
  const [title, setTitle] = useState(event?.title ?? draft.title ?? "");
  const [categoryId, setCategoryId] = useState(event?.categoryId ?? draft.categoryId ?? only ?? "");
  // null means "today", and keeps up when midnight passes.
  const [day, setDay] = useState<number | null>(
    event ? dayStart(wasSleep ? event.end : event.start) : (draft.day ?? null),
  );
  // Times also follow the clock until they are set, as the app can stay open for hours.
  const [pickedStart, setStart] = useState<number | null>(event ? minutesOf(event.start) : (draft.start ?? null));
  const [pickedEnd, setEnd] = useState<number | null>(event ? minutesOf(event.end) : (draft.end ?? null));
  const start = pickedStart ?? minutesOf(now - 60 * MIN);
  const end = pickedEnd ?? minutesOf(now);
  const [open, setOpen] = useState<"date" | "start" | "end" | null>(null);
  const [busy, setBusy] = useState(false);

  const shownDay = day ?? dayStart(now);
  const sleep = categoryId === SLEEP;
  const fallback = sleep ? "Sleep" : categoryId === NAP ? "Nap" : "";
  const range = day === null ? resolveAuto(now, start, end, sleep) : resolveRange(day, start, end, sleep);
  const length = (range.end - range.start) / MIN;
  const nearby = useEvents(dayStart(range.start), dayStart(range.end) + DAY).data;
  const overlap = nearby?.find((e) => e.id !== event?.id && e.start < range.end && e.end > range.start);
  const name = title.trim() || fallback;

  async function submit() {
    if (!name) return toast("Please enter a name.", true);
    if (length <= 0) return toast("The end must be after the start.", true);
    setBusy(true);
    try {
      if (event) {
        // Times that were not touched are kept exactly, even for unusually long events.
        const same = start === minutesOf(event.start) && end === minutesOf(event.end) &&
          day === dayStart(wasSleep ? event.end : event.start) && sleep === wasSleep;
        await api(`/api/events/${event.id}`, "PATCH", {
          title: name,
          categoryId,
          ...(same ? {} : range),
        });
        refresh();
        toast("Changes saved");
      } else {
        await save({ title: name, categoryId, ...range });
        // The next event usually begins where this one ended.
        setTitle("");
        setOpen(null);
        if (!only) {
          setCategoryId("");
          setStart(end);
          setEnd(null);
        }
      }
      onDone?.();
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!event) return;
    setBusy(true);
    if (await deleteEvent(event)) onDone?.();
    else setBusy(false);
  }

  const timeRow = (which: "start" | "end", label: string, value: number, set: (v: number) => void) => (
    <div className="border-t border-line">
      <div className="flex min-h-13 items-center justify-between pr-3 pl-4">
        <span className="text-[17px]">{label}</span>
        <button
          type="button"
          aria-label={`${label}, ${fmtClock(value)}`}
          aria-expanded={open === which}
          onClick={() => setOpen(open === which ? null : which)}
          className={`min-h-11 rounded-xl bg-fill px-4 text-[19px] font-medium tabular-nums ${open === which ? "text-accent" : ""}`}
        >
          {fmtClock(value)}
        </button>
      </div>
      {open === which && (
        <div className="px-4 pb-4">
          <TimeWheel label={label} value={value} onChange={set} />
          {!event && (
            <button
              type="button"
              onClick={() => set(minutesOf(now))}
              className="mx-auto mt-2 block min-h-11 px-4 text-[15px] font-medium text-accent"
            >
              Set to now
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-4"
    >
      <div className="card overflow-hidden">
        {!only && (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            aria-label="Event name"
            placeholder={fallback || "What did you do?"}
            enterKeyHint="done"
            className="h-14 w-full bg-transparent px-4 text-[19px] font-medium outline-none placeholder:font-normal placeholder:text-muted"
          />
        )}
        <div className={only ? "" : "border-t border-line"}>
          <div className="flex min-h-13 items-center justify-between pr-3 pl-4">
            <span className="text-[17px]">{sleep ? "Woke up on" : "Date"}</span>
            <button
              type="button"
              aria-label={`${sleep ? "Woke up on" : "Date"}, ${fmtDate(shownDay)}`}
              aria-expanded={open === "date"}
              onClick={() => setOpen(open === "date" ? null : "date")}
              className={`min-h-11 rounded-xl bg-fill px-4 text-[17px] font-medium ${open === "date" ? "text-accent" : ""}`}
            >
              {shownDay === dayStart(now) ? "Today, " : ""}{fmtDate(shownDay)}
            </button>
          </div>
          {open === "date" && (
            <div className="px-3 pb-3">
              <Calendar
                value={shownDay}
                now={now}
                onChange={(d) => {
                  setDay(d === dayStart(now) ? null : d);
                  setOpen(null);
                }}
              />
            </div>
          )}
        </div>
        {timeRow("start", sleep ? "Fell asleep" : "Starts", start, setStart)}
        {timeRow("end", sleep ? "Woke up" : "Ends", end, setEnd)}
        <p className="flex flex-wrap justify-between gap-x-3 border-t border-line px-4 py-3 text-[15px] text-muted">
          <span>
            {fmtDay(range.start)}, {fmtTime(range.start)} → {range.end - dayStart(range.start) > DAY ? `${fmtDay(range.end)}, ` : ""}
            {fmtTime(range.end)}
          </span>
          <span className="font-semibold text-ink">{fmtDur(Math.max(0, length))}</span>
          {overlap && (
            <span className="w-full">
              Overlaps with “{overlap.title}” ({fmtTime(overlap.start)} – {fmtTime(overlap.end)})
            </span>
          )}
        </p>
      </div>

      {!only && <CategoryPicker value={categoryId} onChange={setCategoryId} auto={!event} />}

      {/* Stays in reach while editing, as the categories fill a phone screen. */}
      <div className={event ? "sticky bottom-0 z-10 -mx-4 flex gap-3 bg-bg px-4 py-3" : "flex gap-3"}>
        {event && (
          <Button kind="danger" onClick={remove} disabled={busy}>Delete</Button>
        )}
        <Button type="submit" className="flex-1" disabled={busy}>
          {busy ? "Saving…" : event ? "Save changes" : sleep ? "Save sleep" : categoryId === NAP ? "Save nap" : "Save event"}
        </Button>
      </div>
    </form>
  );
}

export function CategoryPicker({ value, onChange, auto = true, oneRow = false }: { value: string; onChange: (id: string) => void; auto?: boolean; oneRow?: boolean }) {
  const { categories, aiEnabled } = useProfile();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 px-1 text-[15px] font-medium text-muted">Category</legend>
      <div className={oneRow ? "no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0 [&>*]:shrink-0" : "flex flex-wrap gap-2"}>
        {auto && (
          <Chip selected={!value} onClick={() => onChange("")}>
            {aiEnabled ? "✦ Auto" : "Auto"}
          </Chip>
        )}
        {categories.map((c) => (
          <Chip key={c.id} selected={value === c.id} color={c.color} onClick={() => onChange(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

export function Chip({ selected = false, color, onClick, children }: { selected?: boolean; color?: string; onClick: () => void; children: React.ReactNode }) {
  const hue = color ? colorVar(color) : "var(--accent)";
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium shadow-(--shadow) transition-transform active:scale-95"
      style={{
        background: selected ? `color-mix(in oklab, ${hue} 18%, var(--card))` : "var(--card)",
        outline: selected ? `2px solid ${hue}` : undefined,
        outlineOffset: -2,
      }}
    >
      {color && <Dot color={color} />}
      {children}
    </button>
  );
}

export const EditModal = ({ event, onClose }: { event: TimeEvent; onClose: () => void }) => (
  <Modal title="Edit event" onClose={onClose}>
    <EventForm event={event} onDone={onClose} />
  </Modal>
);
