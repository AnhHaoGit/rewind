import type { Collection } from "mongodb";
import type { EventDoc } from "./db";

/** Distinct names with their latest category, most recently used first. */
export async function recentTitles(events: Collection<EventDoc>, userId: string, limit = 80) {
  const rows = await events
    .aggregate<{ _id: string; categoryId: string }>([
      { $match: { userId, deleted: { $ne: true } } },
      { $sort: { start: -1 } },
      { $group: { _id: "$title", last: { $first: "$start" }, categoryId: { $first: "$categoryId" } } },
      { $sort: { last: -1 } },
      { $limit: limit },
    ])
    .toArray();
  return rows.map((r) => ({ title: r._id, categoryId: r.categoryId }));
}
