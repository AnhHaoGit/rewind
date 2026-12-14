import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { DEFAULT_CATEGORIES } from "./categories";
import { collections, ConfigError, type UserDoc } from "./db";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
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
        sleepTarget: 480,
        timer: null,
        sheets: [],
        createdAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  return {
    user: user!,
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
