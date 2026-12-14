import { MongoClient, type Db, type ObjectId } from "mongodb";
import type { Category, TimeEvent, Timer } from "./types";

export type UserDoc = {
  /** Google account id. */
  _id: string;
  categories: Category[];
  /** Which default categories this account has been given. */
  categoriesVersion?: number;
  sleepTarget: number;
  timer: Timer | null;
  createdAt: Date;
};

export type EventDoc = Omit<TimeEvent, "id" | "start" | "end"> & {
  _id: ObjectId;
  userId: string;
  start: number;
  end: number;
  /** What was typed before AI clean-up. */
  rawTitle: string;
  /** Changed by the user, so a late AI answer leaves it alone. */
  edited?: boolean;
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
  };
}
