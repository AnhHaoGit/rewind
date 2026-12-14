import { requireUser, respond } from "@/lib/api";
import { SLEEP } from "@/lib/categories";
import { collections } from "@/lib/db";

/** Most used names of the last weeks, for one-tap entry. */
export const GET = () =>
  respond(async () => {
    const { user } = await requireUser();
    const { events } = await collections();
    return events
      .aggregate([
        { $match: { userId: user._id, deleted: { $ne: true }, categoryId: { $ne: SLEEP } } },
        { $sort: { start: -1 } },
        { $limit: 150 },
        { $group: { _id: "$title", count: { $sum: 1 }, categoryId: { $first: "$categoryId" }, last: { $max: "$start" } } },
        { $sort: { count: -1, last: -1 } },
        { $limit: 8 },
        { $project: { _id: 0, title: "$_id", categoryId: 1 } },
      ])
      .toArray();
  });
