import { colorVar } from "@/lib/categories";
import { fmtDur } from "@/lib/time";
import type { Category } from "@/lib/types";

export function Goals({ categories, minutes }: { categories: Category[]; minutes: Map<string, number> }) {
  return (
    <ul className="card divide-y divide-line px-4">
      {categories.filter((c) => c.goal).map((c) => {
        const done = minutes.get(c.id) ?? 0;
        const left = c.goal! - done;
        return (
          <li key={c.id} className="py-3.5">
            <div className="flex justify-between gap-3 text-[15px]">
              <span className="font-medium">{c.name}</span>
              <span className="text-muted tabular-nums">
                {fmtDur(done)} of {fmtDur(c.goal!)} · {left > 0 ? `${fmtDur(left)} left` : "Reached ✓"}
              </span>
            </div>
            <div className="relative mt-2 h-2 overflow-hidden rounded-full">
              <div className="absolute inset-0 opacity-20" style={{ background: colorVar(c.color) }} />
              <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (done / c.goal!) * 100)}%`, background: colorVar(c.color) }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
