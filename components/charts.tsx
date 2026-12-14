"use client";

import { useState } from "react";
import { colorVar } from "@/lib/categories";
import { fmtDur } from "@/lib/time";
import { Dot, Segmented } from "./ui";

export type Slice = { id: string; label: string; color: string; minutes: number; note?: string };

const percent = (part: number, whole: number) => {
  const p = whole ? (part / whole) * 100 : 0;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
};

/** Outline-only pie chart with a ranked legend that carries every value. */
export function Donut({ title, slices }: { title: string; slices: Slice[] }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((n, s) => n + s.minutes, 0);
  const shown = slices.find((s) => s.id === active);
  const arcs = slices.map((s, i) => ({
    ...s,
    from: (slices.slice(0, i).reduce((n, p) => n + p.minutes, 0) / total) * 100,
    size: (s.minutes / total) * 100,
  }));
  const gap = slices.length > 1 ? 0.7 : 0;
  const toggle = (id: string) => setActive(active === id ? null : id);

  return (
    <figure className="card p-4 sm:p-5" aria-label={title}>
      <figcaption className="text-[17px] font-semibold">{title}</figcaption>
      <div className="rise relative mx-auto my-5 size-56">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          {arcs.map((a) => (
            <g key={a.id} onPointerEnter={(e) => e.pointerType === "mouse" && setActive(a.id)} onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)} onClick={() => setActive(a.id)} className="cursor-pointer">
              {[7, 18].map((w) => (
                <circle
                  key={w}
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  // The wide transparent ring makes thin slices easy to tap.
                  stroke={w === 18 ? "transparent" : colorVar(a.color)}
                  pointerEvents="stroke"
                  strokeWidth={w === 7 && active === a.id ? 10 : w}
                  strokeOpacity={w === 7 && active && active !== a.id ? 0.35 : 1}
                  pathLength="100"
                  strokeDasharray={`${Math.max(0.4, a.size - gap)} 100`}
                  strokeDashoffset={-a.from - gap / 2}
                  className="transition-all duration-200"
                />
              ))}
            </g>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-9 flex flex-col items-center justify-center text-center">
          <span className="line-clamp-2 text-[13px] leading-tight font-medium text-muted">{shown?.label ?? "Total"}</span>
          <span className="mt-0.5 font-display text-[28px] leading-tight font-semibold tracking-tight">{fmtDur(shown?.minutes ?? total)}</span>
          {shown && <span className="text-[13px] text-muted">{percent(shown.minutes, total)}</span>}
        </div>
      </div>
      <ul>
        {slices.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-pressed={active === s.id}
              onClick={() => toggle(s.id)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-[15px] ${active === s.id ? "bg-fill" : ""}`}
            >
              <Dot color={s.color} />
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              {s.note && <span className="text-[13px] text-muted">{s.note}</span>}
              <span className="text-muted tabular-nums">{fmtDur(s.minutes)}</span>
              <span className="w-10 text-right font-semibold tabular-nums">{percent(s.minutes, total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export type Column = { label: string; name: string; parts: Slice[] };

/** Stacked columns that show how the mix of categories changes over time. */
export function TrendChart({ columns }: { columns: Column[] }) {
  const [mode, setMode] = useState<"share" | "hours">("share");
  const [picked, setPicked] = useState<number | null>(null);
  const totals = columns.map((c) => c.parts.reduce((n, p) => n + p.minutes, 0));
  const lastFilled = totals.findLastIndex((t) => t > 0);
  const at = picked !== null && picked < columns.length ? picked : Math.max(0, lastFilled);
  const peak = Math.max(...totals, 1) / 60;
  const step = [1, 2, 3, 4, 6, 10, 20, 25, 50, 100, 200, 250].find((s) => s * 4 >= peak) ?? 500;
  const top = mode === "share" ? 100 : step * 4;
  const legend = [...new Map(columns.flatMap((c) => c.parts).map((p) => [p.id, p])).values()];

  return (
    <figure className="card p-4 sm:p-5" aria-label="How your time changed">
      <Segmented
        label="Units"
        options={[["share", "Share"], ["hours", "Hours"]] as const}
        value={mode}
        onChange={setMode}
      />
      <div className="mt-6 flex h-56 gap-2">
        <div className="relative w-10 text-right text-[12px] text-muted tabular-nums" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="absolute right-0 translate-y-1/2" style={{ bottom: `${i * 25}%` }}>
              {(top / 4) * i}
              {mode === "share" ? "%" : "h"}
            </span>
          ))}
        </div>
        <div className="relative flex flex-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${i * 25}%` }} />
          ))}
          {columns.map((c, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === at}
              aria-label={`${c.name}: ${fmtDur(totals[i])}`}
              onClick={() => setPicked(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPicked(i)}
              className={`relative flex flex-1 flex-col-reverse items-center gap-0.5 rounded-t-lg ${i === at ? "bg-fill" : ""}`}
            >
              {c.parts.map((p, j) => (
                <span
                  key={p.id}
                  className={`w-3/5 max-w-6 shrink-0 ${j === c.parts.length - 1 ? "rounded-t-[4px]" : ""}`}
                  style={{
                    background: colorVar(p.color),
                    height: `calc(${mode === "share" ? (p.minutes / totals[i]) * 100 : (p.minutes / 60 / top) * 100}% - ${j ? 2 : 0}px)`,
                    minHeight: 1,
                  }}
                />
              ))}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex pl-12 text-center text-[12px] text-muted" aria-hidden>
        {columns.map((c, i) => (
          <span key={i} className={`flex-1 ${i === at ? "font-semibold text-ink" : ""}`}>{c.label}</span>
        ))}
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <p className="flex justify-between text-[15px] font-semibold">
          <span>{columns[at].name}</span>
          <span className="tabular-nums">{fmtDur(totals[at])}</span>
        </p>
        <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">
          {legend.map((l) => {
            const m = columns[at].parts.find((p) => p.id === l.id)?.minutes ?? 0;
            return (
              <li key={l.id} className="flex items-center gap-2.5">
                <Dot color={l.color} />
                <span className="min-w-0 flex-1 truncate">{l.label}</span>
                <span className="text-muted tabular-nums">{m ? fmtDur(m) : "–"}</span>
                <span className="w-10 text-right font-medium tabular-nums">{m ? percent(m, totals[at]) : ""}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </figure>
  );
}
