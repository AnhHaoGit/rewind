import { ObjectId } from "mongodb";
import { tidy } from "@/lib/ai";
import { HttpError, readJson, requireUser, respond } from "@/lib/api";
import { OTHER } from "@/lib/categories";
import { collections, toEvent, type EventDoc } from "@/lib/db";
import { validRange, validTitle } from "@/lib/events";

export const GET = (req: Request) =>
  respond(async () => {
    const { user } = await requireUser();
    const q = new URL(req.url).searchParams;
    const from = Number(q.get("from") ?? NaN);
    const to = Number(q.get("to") ?? NaN);
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to)) throw new HttpError(400, "Invalid period.");
    const { events } = await collections();
    const docs = await events
      .find({ userId: user._id, start: { $lt: to }, end: { $gt: from }, deleted: { $ne: true } })
      .sort({ start: 1 })
      .toArray();
    return docs.map(toEvent);
  });

export const POST = (req: Request) =>
  respond(async () => {
    const { user } = await requireUser();
    const body = await readJson(req);
    const rawTitle = validTitle(body.title);
    const range = validRange(body.start, body.end);
    const chosen = user.categories.find((c) => c.id === body.categoryId)?.id;
    const { events } = await collections();

    // A name used before keeps its spelling and category without asking the AI.
    const title = tidy(rawTitle);
    const known = await events.findOne(
      { userId: user._id, title, deleted: { $ne: true } },
      { sort: { start: -1 }, collation: { locale: "en", strength: 2 } },
    );
    const doc: EventDoc = {
      _id: new ObjectId(),
      userId: user._id,
      title: known?.title ?? title,
      rawTitle,
      ...range,
      categoryId: chosen ?? known?.categoryId ?? OTHER,
      source: body.source === "timer" ? "timer" : "manual",
      createdAt: new Date(),
    };
    await events.insertOne(doc);
    return { event: toEvent(doc), polish: !known, autoCategory: !chosen };
  });
