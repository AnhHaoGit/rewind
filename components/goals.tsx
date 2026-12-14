import { colorVar } from "@/lib/categories";
import { fmtDur } from "@/lib/time";
import type { Category } from "@/lib/types";
import { Ring } from "./ui";

export function Goals({ categories, minutes }: { categories: Category[]; minutes: Map<string, number> }) {
  return (
    <ul className="card divide-y divide-line px-4">
      {categories.filter((c) => c.goal).map((c) => {
        const done = minutes.get(c.id) ?? 0;
        const left = c.goal! - done;
        const percent = Math.floor((done / c.goal!) * 100);
        return (
          <li key={c.id} className="flex items-center gap-4 py-3.5">
            <Ring value={percent} color={colorVar(c.color)} className="size-14" width={12}>
              <span className="font-display text-[13px] font-semibold">{percent}%</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-medium">{c.name}</p>
              <p className="text-[15px] text-muted">
                {fmtDur(done)} of {fmtDur(c.goal!)} · {left > 0 ? `${fmtDur(left)} left` : "Reached ✓"}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
