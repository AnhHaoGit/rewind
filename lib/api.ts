import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { CATEGORIES_VERSION, DEFAULT_CATEGORIES, NAP, SLEEP, withNewDefaults } from "./categories";
import { collections, ConfigError, type UserDoc } from "./db";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Accounts made before the Nap category existed get it on their next visit. */
async function withNap(user: UserDoc): Promise<UserDoc> {
  if (user.categories.some((c) => c.id === NAP)) return user;
  const { users, events } = await collections();
  const categories = [...user.categories];
  const own = categories.findIndex((c) => c.name.trim().toLowerCase() === "nap");
  if (own >= 0) {
    // Their own "Nap" category becomes the built-in one, with its events.
    await events.updateMany({ userId: user._id, categoryId: categories[own].id }, { $set: { categoryId: NAP } });
    categories[own] = { ...categories[own], id: NAP };
  } else {
    const nap = DEFAULT_CATEGORIES.find((c) => c.id === NAP)!;
    categories.splice(categories.findIndex((c) => c.id === SLEEP) + 1, 0, nap);
  }
  await users.updateOne({ _id: user._id, "categories.id": { $ne: NAP } }, { $set: { categories } });
  return { ...user, categories };
}

/** Gives older accounts the newer default categories once, so removing one later sticks. */
async function withLatest(user: UserDoc): Promise<UserDoc> {
  if ((user.categoriesVersion ?? 1) >= CATEGORIES_VERSION) return user;
  const { users } = await collections();
  const set = { categories: withNewDefaults(user.categories), categoriesVersion: CATEGORIES_VERSION };
  await users.updateOne({ _id: user._id, categoriesVersion: user.categoriesVersion ?? { $exists: false } }, { $set: set });
  return { ...user, ...set };
}

type Identity = { name: string; email: string; image: string };

export async function requireUser(): Promise<{ user: UserDoc; identity: Identity }> {
  const session = (await getServerSession(authOptions)) as
    | { userId?: string; user?: { name?: string; email?: string; image?: string } }
    | null;
  if (!session?.userId) throw new HttpError(401, "Please sign in.");
  const { users } = await collections();
  const user = await users.findOneAndUpdate(
    { _id: session.userId },
    {
      $setOnInsert: {
        categories: DEFAULT_CATEGORIES,
        categoriesVersion: CATEGORIES_VERSION,
        sleepTarget: 480,
        timer: null,
        createdAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  return {
    user: await withLatest(await withNap(user!)),
    identity: {
      name: session.user?.name ?? "",
      email: session.user?.email ?? "",
      image: session.user?.image ?? "",
    },
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Invalid request.");
  return body;
}

/** Runs a handler and turns errors into JSON responses. */
export async function respond(run: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await run());
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof ConfigError) return Response.json({ error: e.message }, { status: 503 });
    // Next.js uses thrown values with a digest to control rendering.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
