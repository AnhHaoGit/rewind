import { MongoClient, type Db, type ObjectId } from "mongodb";
import type { Category, SheetLink, TimeEvent, Timer } from "./types";

export type UserDoc = {
  /** Google account id. */
  _id: string;
  categories: Category[];
  sleepTarget: number;
  timer: Timer | null;
  sheets: SheetLink[];
  createdAt: Date;
};

export type EventDoc = Omit<TimeEvent, "id" | "start" | "end"> & {
  _id: ObjectId;
  userId: string;
  start: number;
  end: number;
  /** What was typed before AI clean-up. */
  rawTitle: string;
  sheetId?: string;
  /** Identifies a spreadsheet row, so syncing twice never duplicates it. */
  sourceKey?: string;
  /** Changed in Rewind, so a sync leaves it alone. */
  edited?: boolean;
  /** Deleted spreadsheet rows stay as markers, or the next sync would restore them. */
  deleted?: boolean;
  createdAt: Date;
};

export class ConfigError extends Error {}

const store = globalThis as typeof globalThis & { _rewindDb?: Promise<Db> };

async function open(uri: string): Promise<Db> {
  const client = await new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
  }).connect();
  const db = client.db(process.env.MONGODB_DB || "rewind");
  const events = db.collection<EventDoc>("events");
  await events.createIndex({ userId: 1, start: 1 });
  await events.createIndex(
    { userId: 1, sourceKey: 1 },
    { unique: true, partialFilterExpression: { sourceKey: { $type: "string" } } },
  );
  return db;
}

export async function collections() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new ConfigError("MONGODB_URI is not set on the server.");
  store._rewindDb ??= open(uri).catch((e) => {
    store._rewindDb = undefined;
    throw e;
  });
  const db = await store._rewindDb;
  return { users: db.collection<UserDoc>("users"), events: db.collection<EventDoc>("events") };
}

export function toEvent(d: EventDoc): TimeEvent {
  return {
    id: d._id.toHexString(),
    title: d.title,
    start: d.start,
    end: d.end,
    categoryId: d.categoryId,
    source: d.source,
    ...(d.extra?.length && { extra: d.extra }),
  };
}
