import { ObjectId } from "mongodb";
import { cleanTitles } from "@/lib/ai";
import { HttpError, readJson, requireUser, respond } from "@/lib/api";
import { collections, toEvent } from "@/lib/db";
import { recentTitles } from "@/lib/titles";

export const maxDuration = 30;

/** Called right after saving, so the save itself never waits for the AI. */
export const POST = (req: Request, ctx: RouteContext<"/api/events/[id]/polish">) =>
  respond(async () => {
    const { user } = await requireUser();
    const { id } = await ctx.params;
    const { autoCategory } = await readJson(req);
    if (!ObjectId.isValid(id)) throw new HttpError(404, "Event not found.");
    const { events } = await collections();
    const filter = { _id: new ObjectId(id), userId: user._id, edited: { $ne: true } };
    const doc = await events.findOne(filter);
    if (!doc) throw new HttpError(404, "Event not found.");
    const known = (await recentTitles(events, user._id)).map((t) => t.title).filter((t) => t !== doc.title);
    const [clean] = await cleanTitles([doc.rawTitle], user.categories, known, 15_000);
    // The filter skips events the user edited while the AI was working.
    const updated = await events.findOneAndUpdate(
      filter,
      {
        $set: {
          title: clean.title,
          ...(autoCategory === true && clean.categoryId && { categoryId: clean.categoryId }),
        },
      },
      { returnDocument: "after" },
    );
    return toEvent(updated ?? doc);
  });
