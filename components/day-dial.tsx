import { categoryOf, colorVar } from "@/lib/categories";
import { within } from "@/lib/stats";
import { DAY, dayStart } from "@/lib/time";
import type { Category, TimeEvent } from "@/lib/types";

const point = (share: number, r: number) => {
  const a = share * 2 * Math.PI - Math.PI / 2;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
};

/** Today as a 24-hour clock face, midnight at the top. Decorative: the list below has the details. */
export function DayDial({ events, categories, now, className }: { events: TimeEvent[]; categories: Category[]; now: number; className: string }) {
  const day = dayStart(now);
  const [x, y] = point((now - day) / DAY, 43);
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <circle cx="50" cy="50" r="43" fill="none" stroke="var(--fill)" strokeWidth="9" />
      <g transform="rotate(-90 50 50)">
        {within(events, day, day + DAY).map((e) => {
          const from = (Math.max(e.start, day) - day) / DAY;
          const size = (Math.min(e.end, day + DAY) - day) / DAY - from;
          return (
            <circle
              key={e.id}
              cx="50"
              cy="50"
              r="43"
              fill="none"
              strokeWidth="9"
              stroke={colorVar(categoryOf(categories, e.categoryId).color)}
              opacity={e.start > now ? 0.4 : 1}
              pathLength="100"
              strokeDasharray={`${Math.max(0.5, size * 100 - 0.5)} 200`}
              strokeDashoffset={-from * 100}
              className="draw"
            />
          );
        })}
      </g>
      {Array.from({ length: 24 }, (_, i) => {
        const [x1, y1] = point(i / 24, 34.5);
        const [x2, y2] = point(i / 24, i % 6 ? 33 : 31);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--muted)" strokeWidth={i % 6 ? 0.6 : 1.2} strokeLinecap="round" opacity={i % 6 ? 0.5 : 1} />;
      })}
      {[0, 6, 12, 18].map((h) => {
        const [tx, ty] = point(h / 24, 24.5);
        return (
          <text key={h} x={tx} y={ty} fill="var(--muted)" fontSize="8" fontWeight="600" textAnchor="middle" dominantBaseline="central" className="font-display">{h}</text>
        );
      })}
      <circle cx={x} cy={y} r="3.6" fill="var(--ink)" stroke="var(--accent-fill)" strokeWidth="2" />
    </svg>
  );
}
