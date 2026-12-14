import { aiEnabled } from "@/lib/ai";
import { HttpError, readJson, requireUser, respond } from "@/lib/api";
import { OTHER, parseCategories } from "@/lib/categories";
import { collections, type UserDoc } from "@/lib/db";
import { MIN } from "@/lib/time";
import type { Profile, Timer } from "@/lib/types";

const toProfile = (user: UserDoc, identity: { name: string; email: string; image: string }): Profile => ({
  ...identity,
  categories: user.categories,
  sleepTarget: user.sleepTarget,
  timer: user.timer,
  sheets: user.sheets,
  aiEnabled: aiEnabled(),
});

export const GET = () =>
  respond(async () => {
    const { user, identity } = await requireUser();
    return toProfile(user, identity);
  });

function parseTimer(v: unknown): Timer | null {
  if (v === null) return null;
  const t = v as Partial<Timer>;
  if (typeof t !== "object" || typeof t.title !== "string" || typeof t.categoryId !== "string")
    throw new HttpError(400, "Invalid timer.");
  if (!Number.isSafeInteger(t.start) || t.start! % MIN) throw new HttpError(400, "Invalid timer.");
  return { title: t.title.slice(0, 200), categoryId: t.categoryId.slice(0, 40), start: t.start! };
}

export const PATCH = (req: Request) =>
  respond(async () => {
    const { user, identity } = await requireUser();
    const body = await readJson(req);
    const { users, events } = await collections();
    const set: Partial<UserDoc> = {};

    if ("timer" in body) set.timer = parseTimer(body.timer);
    if ("sleepTarget" in body) {
      const n = body.sleepTarget;
      if (!Number.isInteger(n) || (n as number) < 180 || (n as number) > 840)
        throw new HttpError(400, "Choose a target between 3 and 14 hours.");
      set.sleepTarget = n as number;
    }
    if ("categories" in body) {
      const categories = parseCategories(body.categories);
      if (!categories) throw new HttpError(400, "Please check the category names.");
      set.categories = categories;
    }
    if ("unlinkSheet" in body) set.sheets = user.sheets.filter((s) => s.id !== body.unlinkSheet);
    if (!Object.keys(set).length) throw new HttpError(400, "Nothing to change.");

    const updated = await users.findOneAndUpdate({ _id: user._id }, { $set: set }, { returnDocument: "after" });
    if (set.categories) {
      const kept = set.categories;
      const removed = user.categories.filter((c) => !kept.some((k) => k.id === c.id)).map((c) => c.id);
      if (removed.length)
        await events.updateMany(
          { userId: user._id, categoryId: { $in: removed } },
          { $set: { categoryId: OTHER } },
        );
    }
    return toProfile(updated!, identity);
  });
