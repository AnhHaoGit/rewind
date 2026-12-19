import assert from "node:assert/strict";
import { test } from "node:test";
import { COLORS, DEFAULT_CATEGORIES, OTHER, PICKER_COLORS, parseCategories, withNewDefaults } from "../lib/categories";
import { buckets, byCategory, coveredMinutes, restDays, sleepSummary } from "../lib/stats";
import { DAY, fmtClock, periodOf, resolveAuto, resolveRange, shiftPeriod } from "../lib/time";
import type { TimeEvent } from "../lib/types";

const t = (s: string) => Date.parse(`${s}Z`);
let n = 0;
const ev = (start: string, end: string, categoryId = "sleep", title = "x"): TimeEvent => ({
  id: String(n++), title, start: t(start), end: t(end), categoryId, source: "manual",
});

test("sleep is logged by the morning, other events by their start", () => {
  const day = t("2026-12-14T00:00");
  assert.deepEqual(resolveRange(day, 23 * 60, 7 * 60, true), { start: t("2026-12-13T23:00"), end: t("2026-12-14T07:00") });
  assert.deepEqual(resolveRange(day, 60, 8 * 60, true), { start: t("2026-12-14T01:00"), end: t("2026-12-14T08:00") });
  assert.deepEqual(resolveRange(day, 23 * 60, 30, false), { start: t("2026-12-14T23:00"), end: t("2026-12-15T00:30") });
  assert.equal(resolveAuto(t("2026-12-14T00:40"), 23 * 60, 30, false).end, t("2026-12-14T00:30"));
});

test("nights group bedtimes before and after midnight, naps stay apart", () => {
  const list = restDays([
    ev("2026-12-12T23:30", "2026-12-13T07:00"),
    ev("2026-12-14T00:30", "2026-12-14T04:00"),
    ev("2026-12-14T04:30", "2026-12-14T08:00"),
    ev("2026-12-14T13:00", "2026-12-14T13:30", "nap"),
    ev("2026-12-14T17:00", "2026-12-14T17:20"),
    ev("2026-12-15T12:00", "2026-12-15T12:20", "nap"),
  ]);
  assert.deepEqual(list.map((x) => [x.day, x.night?.asleep, x.naps]), [
    [t("2026-12-13T00:00"), 450, 0],
    [t("2026-12-14T00:00"), 420, 50],
    [t("2026-12-15T00:00"), undefined, 20],
  ]);
  const s = sleepSummary(list.flatMap((x) => x.night ?? []), 480)!;
  assert.equal(fmtClock(s.bedtime), "00:00");
  assert.equal(s.debt, 90);
});

test("statistics split events at midnight and stop at the window", () => {
  const list = [ev("2026-12-13T23:00", "2026-12-14T07:00"), ev("2026-12-14T06:00", "2026-12-14T09:00", "code")];
  const day = t("2026-12-14T00:00");
  const c = byCategory(list, day, t("2026-12-14T08:00"), new Set(["sleep", "code"]));
  assert.deepEqual([c.get("sleep"), c.get("code")], [420, 120]);
  assert.equal(coveredMinutes(list, day, t("2026-12-14T08:00")), 480);
});

test("periods", () => {
  assert.deepEqual(periodOf("week", t("2026-12-20T23:59")), { start: t("2026-12-14T00:00"), end: t("2026-12-21T00:00") });
  assert.equal(shiftPeriod("month", t("2026-03-31T10:00"), -1), t("2026-02-01T00:00"));
  const b = buckets("month", t("2026-12-14T00:00"));
  assert.deepEqual(b.map((x) => x.label), ["1–6", "7–13", "14–20", "21–27", "28–31"]);
  assert.equal(b.reduce((s, x) => s + x.end - x.start, 0), 31 * DAY);
  assert.equal(buckets("year", t("2026-12-14T00:00")).length, 12);
});

test("older accounts get the new categories once, without doubling their own", () => {
  const fresh = ["cleaning", "routine", "planning"];
  const old = DEFAULT_CATEGORIES.filter((c) => !fresh.includes(c.id));
  assert.deepEqual(withNewDefaults(old), DEFAULT_CATEGORIES);
  assert.deepEqual(withNewDefaults(DEFAULT_CATEGORIES), DEFAULT_CATEGORIES);
  const ids = withNewDefaults([{ id: "mine", name: "Dọn dẹp".normalize("NFD"), color: "blue" }, ...old]).map((c) => c.id);
  assert.ok(!ids.includes("cleaning") && ids.includes("planning"));
  assert.equal(ids.at(-1), OTHER);
  assert.ok(parseCategories(DEFAULT_CATEGORIES));
});

test("the colour picker offers every colour once", () => {
  assert.deepEqual([...PICKER_COLORS].sort(), [...COLORS].sort());
});

test("23:00-01:00 logged the next morning counts one hour on each day", () => {
  const r = resolveAuto(t("2026-12-19T09:00"), 23 * 60, 60, false);
  assert.deepEqual(r, { start: t("2026-12-18T23:00"), end: t("2026-12-19T01:00") });
  const list = [{ ...ev("2026-12-18T23:00", "2026-12-19T01:00", "code"), ...r }];
  const known = new Set(["code"]);
  assert.equal(byCategory(list, t("2026-12-18T00:00"), t("2026-12-19T00:00"), known).get("code"), 60);
  assert.equal(byCategory(list, t("2026-12-19T00:00"), t("2026-12-20T00:00"), known).get("code"), 60);
});
