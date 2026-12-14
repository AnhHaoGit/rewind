"use client";

import { useState } from "react";
import { DAY, dayStart, fmtDayNumber, fmtLongDay, periodLabel, periodOf, shiftPeriod, weekStart } from "@/lib/time";
import { Icon } from "./ui";

/**
 * Month calendar, always in English. The browser's own date field follows the
 * language of the device and can't be changed by a page.
 */
export function Calendar({ value, now, max, onChange }: { value: number; now: number; max?: number; onChange: (day: number) => void }) {
  const [month, setMonth] = useState(() => periodOf("month", value).start);
  const { start, end } = periodOf("month", month);
  const first = weekStart(start);
  const days = Array.from({ length: Math.ceil((end - first) / (7 * DAY)) * 7 }, (_, i) => first + i * DAY);
  const arrow = "grid size-11 place-items-center rounded-full text-accent";

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setMonth(shiftPeriod("month", month, -1))} className={arrow}>
          <Icon name="left" className="size-5" />
        </button>
        <p aria-live="polite" className="text-[17px] font-semibold">{periodLabel("month", month, now)}</p>
        <button type="button" aria-label="Next month" disabled={max !== undefined && end > max} onClick={() => setMonth(end)} className={arrow}>
          <Icon name="right" className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 justify-items-center text-center">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d} aria-hidden className="py-1.5 text-[12px] font-medium text-muted">{d}</span>
        ))}
        {days.map((d) => {
          if (d < start || d >= end) return <span key={d} />;
          const selected = d === dayStart(value);
          const today = d === dayStart(now);
          return (
            <button
              key={d}
              type="button"
              aria-label={`${fmtLongDay(d)}${today ? ", today" : ""}`}
              aria-pressed={selected}
              disabled={max !== undefined && d > max}
              onClick={() => onChange(d)}
              className={`grid size-11 place-items-center rounded-full text-[17px] tabular-nums transition-colors ${
                selected ? "bg-accent-fill font-semibold text-white" : today ? "font-semibold text-accent" : "hover:bg-fill"
              }`}
            >
              {fmtDayNumber(d)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
