import { createHash, randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { cleanTitles, detectColumns, tidy, type Cleaned } from "@/lib/ai";
import { HttpError, readJson, requireUser, respond } from "@/lib/api";
import { COLORS, OTHER } from "@/lib/categories";
import { collections, type EventDoc } from "@/lib/db";
import { guessColumns, parseCsv, plain, readRows, sheetSource, usable } from "@/lib/sheet";
import { titleKey } from "@/lib/stats";
import { recentTitles } from "@/lib/titles";
import type { Category, SheetLink } from "@/lib/types";

export const maxDuration = 60;

const PRIVATE =
  "Rewind can't open this sheet. In Google Sheets choose Share → Anyone with the link → Viewer, then try again.";
const VIETNAMESE: Record<string, string> = {
  hoc: "study", "hoc tap": "study", "tap luyen": "workout", "gia dinh": "family", "cau lac bo": "club",
  clb: "club", "cac viec khac": OTHER, khac: OTHER, "viec khac": OTHER, "ban be": "friends",
  "giai tri": "entertainment", ngu: "sleep", "the thao": "sports", an: "food", "an uong": "food",
  "nguoi yeu": "girlfriend", "ban gai": "girlfriend", "lap trinh": "code",
};
const BATCH = 60;
const MAX_BATCHES = 5;

async function download(csv: string): Promise<string> {
  const res = await fetch(csv, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!res) throw new HttpError(502, "Google Sheets did not answer. Please try again.");
  if (!res.ok || !res.headers.get("content-type")?.includes("csv")) throw new HttpError(400, PRIVATE);
  const text = await res.text();
  if (text.length > 8_000_000) throw new HttpError(400, "This sheet is too large.");
  return text;
}

export const POST = (req: Request) =>
  respond(async () => {
    const { user } = await requireUser();
    const body = await readJson(req);
    const url = typeof body.url === "string" ? body.url.slice(0, 500) : "";
    const source = sheetSource(url);
    if (!source) throw new HttpError(400, "Please paste a Google Sheets link.");
    if (!Number.isSafeInteger(body.now)) throw new HttpError(400, "Invalid time.");

    const table = parseCsv(await download(source.csv));
    let layout = guessColumns(table);
    if (!layout) {
      const detected = await detectColumns(table);
      if (detected && usable(detected.columns)) layout = detected;
    }
    if (!layout)
      throw new HttpError(400, "Couldn't find the columns. The sheet needs a date, event name, start and end time.");
    const { rows, skipped } = readRows(table, layout.header, layout.columns, body.now as number);
    if (!rows.length) throw new HttpError(400, "No complete rows were found in this sheet.");

    // Identical rows get a counter so that both are kept.
    const seen = new Map<string, number>();
    const keyed = rows.map((row) => {
      const base = JSON.stringify([row.start, row.end, titleKey(row.title)]);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      const hash = createHash("sha256").update(`${base}#${n}`).digest("hex").slice(0, 32);
      return { ...row, key: `${source.id}:${hash}` };
    });

    const { users, events } = await collections();
    const existing = new Set(
      (await events.find({ userId: user._id, sheetId: source.id }).project<{ sourceKey: string }>({ sourceKey: 1 }).toArray())
        .map((e) => e.sourceKey),
    );
    const fresh = keyed.filter((r) => !existing.has(r.key));

    // Categories the app doesn't know yet are added to the profile.
    const categories: Category[] = [...user.categories];
    const added: Category[] = [];
    const matches = new Map<string, string>();
    for (const { category } of fresh) {
      const name = plain(category);
      if (!name || matches.has(name)) continue;
      let found = categories.find((c) => plain(c.name) === name || c.id === (VIETNAMESE[name] ?? name));
      if (!found && categories.length < 40) {
        const color = COLORS.find((c) => !categories.some((k) => k.color === c)) ?? COLORS[categories.length % COLORS.length];
        found = { id: randomUUID().slice(0, 8), name: tidy(category).slice(0, 40), color };
        categories.push(found);
        added.push(found);
      }
      matches.set(name, found?.id ?? OTHER);
    }

    const known = await recentTitles(events, user._id, 1000);
    const cleaned = new Map<string, Cleaned>(known.map((t) => [titleKey(t.title), t]));
    const todo = [...new Map(fresh.map((r) => [titleKey(r.title), r.title]))]
      .filter(([k]) => !cleaned.has(k))
      .map(([, t]) => t);
    const batches = Array.from({ length: Math.min(MAX_BATCHES, Math.ceil(todo.length / BATCH)) }, (_, i) =>
      todo.slice(i * BATCH, (i + 1) * BATCH),
    );
    await Promise.all(
      batches.map(async (batch) => {
        const result = await cleanTitles(batch, categories, known.map((t) => t.title));
        batch.forEach((t, i) => cleaned.set(titleKey(t), result[i]));
      }),
    );

    if (added.length) await users.updateOne({ _id: user._id }, { $push: { categories: { $each: added } } });
    if (fresh.length) {
      const docs = fresh.map((r): EventDoc => {
        const clean = cleaned.get(titleKey(r.title));
        return {
          _id: new ObjectId(),
          userId: user._id,
          title: clean?.title ?? tidy(r.title),
          rawTitle: r.title,
          start: r.start,
          end: r.end,
          categoryId: matches.get(plain(r.category)) ?? clean?.categoryId ?? OTHER,
          source: "sheet",
          extra: r.extra,
          sheetId: source.id,
          sourceKey: r.key,
          createdAt: new Date(),
        };
      });
      // Upserts, so two syncs at the same time can't collide.
      await events.bulkWrite(
        docs.map((d) => ({
          updateOne: { filter: { userId: d.userId, sourceKey: d.sourceKey }, update: { $setOnInsert: d }, upsert: true },
        })),
        { ordered: false },
      );
    }
    // Rows that are gone from the sheet, unless they were edited here.
    const { deletedCount: removed } = await events.deleteMany({
      userId: user._id,
      sheetId: source.id,
      sourceKey: { $nin: keyed.map((r) => r.key) },
      edited: { $ne: true },
    });

    const link: SheetLink = { id: source.id, url, lastSync: body.now as number, count: rows.length };
    await users.updateOne({ _id: user._id }, { $pull: { sheets: { id: source.id } } });
    await users.updateOne({ _id: user._id }, { $push: { sheets: link } });
    return { added: fresh.length, removed, skipped, total: rows.length };
  });
