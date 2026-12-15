import type { Category } from "./types";

/** Keys of the --c-* variables in globals.css. */
export const COLORS = [
  "blue", "orange", "aqua", "yellow", "magenta", "green",
  "violet", "red", "sky", "brown", "plum", "gray", "lilac",
  "teal", "peach", "lime", "indigo", "navy", "mint", "forest", "olive", "gold",
  "grape", "rose", "crimson", "sand", "slate", "graphite",
] as const;

/** The same colours ordered around the colour wheel, for the colour picker. */
export const PICKER_COLORS: readonly (typeof COLORS)[number][] = [
  "red", "crimson", "rose", "magenta", "peach", "orange", "brown",
  "sand", "yellow", "gold", "olive", "lime", "green", "forest",
  "mint", "aqua", "teal", "sky", "blue", "indigo", "navy",
  "violet", "lilac", "grape", "plum", "slate", "gray", "graphite",
];

export const SLEEP = "sleep";
export const NAP = "nap";
export const OTHER = "other";
/** The app depends on these, so they can be renamed but not removed. */
export const LOCKED = [SLEEP, NAP, OTHER];
export const isRest = (id: string) => id === SLEEP || id === NAP;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "study", name: "Study", color: "blue" },
  { id: "code", name: "Code", color: "orange" },
  { id: "workout", name: "Workout", color: "aqua" },
  { id: "food", name: "Food", color: "yellow" },
  { id: "girlfriend", name: "Girlfriend", color: "magenta" },
  { id: "family", name: "Family", color: "green" },
  { id: SLEEP, name: "Sleep", color: "violet" },
  { id: NAP, name: "Nap", color: "lilac" },
  { id: "sports", name: "Sports", color: "red" },
  { id: "club", name: "Club", color: "sky" },
  { id: "friends", name: "Friends", color: "brown" },
  { id: "entertainment", name: "Entertainment", color: "plum" },
  { id: "cleaning", name: "Cleaning", color: "teal" },
  { id: "routine", name: "Daily routine", color: "peach" },
  { id: "planning", name: "Planning", color: "lime" },
  { id: OTHER, name: "Other", color: "gray" },
];

/** Raise this when adding default categories, so existing accounts get them once. */
export const CATEGORIES_VERSION = 2;
/** Added in version 2, with names people may already have given their own category. */
const ADDED: Record<string, string[]> = {
  cleaning: ["cleaning", "dọn dẹp"],
  routine: ["daily routine", "sinh hoạt hàng ngày"],
  planning: ["planning", "lên kế hoạch"],
};

/** Adds the newer defaults before "Other", skipping any the user already made. */
export function withNewDefaults(categories: Category[]): Category[] {
  const names = categories.map((c) => c.name.normalize("NFC").trim().toLowerCase());
  const fresh = DEFAULT_CATEGORIES.filter(
    (c) => ADDED[c.id] && !categories.some((own) => own.id === c.id) && !ADDED[c.id].some((n) => names.includes(n)),
  );
  const other = categories.findIndex((c) => c.id === OTHER);
  const at = other < 0 ? categories.length : other;
  return [...categories.slice(0, at), ...fresh, ...categories.slice(at)];
}

export const colorVar = (key: string) =>
  `var(--c-${(COLORS as readonly string[]).includes(key) ? key : "gray"})`;

export function categoryOf(categories: Category[], id: string): Category {
  return (
    categories.find((c) => c.id === id) ??
    categories.find((c) => c.id === OTHER) ?? { id: OTHER, name: "Other", color: "gray" }
  );
}

/** Returns a clean category list, or null when the input is invalid. */
export function parseCategories(input: unknown): Category[] | null {
  if (!Array.isArray(input) || input.length > 80) return null;
  const out: Category[] = [];
  for (const c of input) {
    if (!c || typeof c.id !== "string" || !/^[\w-]{1,40}$/.test(c.id)) return null;
    if (typeof c.name !== "string" || !c.name.trim() || c.name.length > 40) return null;
    if (!(COLORS as readonly string[]).includes(c.color)) return null;
    if (out.some((o) => o.id === c.id)) return null;
    const goal = Number.isInteger(c.goal) && c.goal > 0 && c.goal <= 7 * 1440 ? c.goal : undefined;
    out.push({ id: c.id, name: c.name.trim(), color: c.color, ...(goal && { goal }) });
  }
  return LOCKED.every((id) => out.some((c) => c.id === id)) ? out : null;
}
