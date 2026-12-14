import { ObjectId } from "mongodb";
import { HttpError, readJson, requireUser, respond } from "@/lib/api";
import { collections, toEvent, type EventDoc } from "@/lib/db";
import { validRange, validTitle } from "@/lib/events";

type Ctx = RouteContext<"/api/events/[id]">;

async function find(ctx: Ctx) {
  const { user } = await requireUser();
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) throw new HttpError(404, "Event not found.");
  const { events } = await collections();
  const filter = { _id: new ObjectId(id), userId: user._id };
  const doc = await events.findOne(filter);
  if (!doc || doc.deleted) throw new HttpError(404, "Event not found.");
  return { user, events, filter, doc };
}

export const PATCH = (req: Request, ctx: Ctx) =>
  respond(async () => {
    const { user, events, filter, doc } = await find(ctx);
    const body = await readJson(req);
    const set: Partial<EventDoc> = {
      title: validTitle(body.title ?? doc.title),
      ...validRange(body.start ?? doc.start, body.end ?? doc.end),
      edited: true,
    };
    if (user.categories.some((c) => c.id === body.categoryId)) set.categoryId = body.categoryId as string;
    const updated = await events.findOneAndUpdate(filter, { $set: set }, { returnDocument: "after" });
    return toEvent(updated!);
  });

export const DELETE = (_req: Request, ctx: Ctx) =>
  respond(async () => {
    const { events, filter, doc } = await find(ctx);
    if (doc.sourceKey) await events.updateOne(filter, { $set: { deleted: true } });
    else await events.deleteOne(filter);
    return { ok: true };
  });
