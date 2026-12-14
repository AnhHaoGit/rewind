"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const ITEM = 38;
const VISIBLE = 5;
const REPEAT = 7;

/** One spinning column, like the iPhone alarm. Loops endlessly. */
function Column({ count, value, label, onChange }: { count: number; value: number; label: string; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const current = useRef(value);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const middle = Math.floor(REPEAT / 2) * count;

  /** Tilts and fades the rows around the centre. */
  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const at = el.scrollTop / ITEM;
    const first = Math.max(0, Math.floor(at) - 4);
    for (let i = first; i < first + 10 && i < el.children.length; i++) {
      const d = i - at;
      const row = el.children[i] as HTMLElement;
      row.style.transform = `perspective(400px) rotateX(${Math.max(-70, Math.min(70, d * -20))}deg)`;
      row.style.opacity = String(Math.max(0.15, 1 - Math.abs(d) * 0.34));
    }
  }, []);

  const jump = useCallback(
    (v: number) => {
      const el = ref.current;
      if (el) el.scrollTop = (middle + v) * ITEM;
      paint();
    },
    [middle, paint],
  );

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (current.current !== value || el.scrollTop === 0) {
      current.current = value;
      jump(value);
    }
  }, [value, jump]);

  useEffect(() => () => clearTimeout(settle.current), []);

  const onScroll = () => {
    const el = ref.current;
    if (!el || !el.offsetHeight) return;
    paint();
    const v = Math.round(el.scrollTop / ITEM) % count;
    if (v !== current.current) {
      current.current = v;
      onChange(v);
    }
    // Once it stops, return to the middle copy so there is always room to spin.
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const row = Math.round(el.scrollTop / ITEM);
      if (Math.abs(row - middle - v) >= count) jump(current.current);
    }, 160);
  };

  const step = (by: number) => {
    const v = (value + by + count) % count;
    current.current = v;
    jump(v);
    onChange(v);
  };

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      onScroll={onScroll}
      onKeyDown={(e) => {
        const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[e.key];
        if (!by) return;
        e.preventDefault();
        step(by);
      }}
      className="no-scrollbar w-20 snap-y snap-mandatory overflow-y-scroll overscroll-contain rounded-xl"
      style={{ height: ITEM * VISIBLE, paddingBlock: ITEM * Math.floor(VISIBLE / 2) }}
    >
      {Array.from({ length: count * REPEAT }, (_, i) => (
        <div
          key={i}
          aria-hidden
          onClick={() => ref.current?.scrollTo({ top: i * ITEM, behavior: "smooth" })}
          className="flex cursor-pointer snap-center items-center justify-center text-[23px] tabular-nums select-none"
          style={{ height: ITEM }}
        >
          {String(i % count).padStart(2, "0")}
        </div>
      ))}
    </div>
  );
}

/** value is in minutes after midnight. */
export function TimeWheel({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  // Both columns can spin at once, so each change builds on the latest value.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const set = (v: number) => {
    latest.current = v;
    onChange(v);
  };
  return (
    <div className="relative flex justify-center gap-2">
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[38px] -translate-y-1/2 rounded-xl bg-fill" />
      <Column label={`${label}, hour`} count={24} value={Math.floor(value / 60)} onChange={(h) => set(h * 60 + (latest.current % 60))} />
      <span className="self-center text-[23px] font-medium" aria-hidden>:</span>
      <Column label={`${label}, minute`} count={60} value={value % 60} onChange={(m) => set(Math.floor(latest.current / 60) * 60 + m)} />
    </div>
  );
}
