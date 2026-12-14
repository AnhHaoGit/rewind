import assert from "node:assert/strict";
import { test } from "node:test";
import { guessColumns, parseCsv, parseDuration, parseTime, readRows, sheetSource } from "../lib/sheet";
import { buckets, byCategory, coveredMinutes, nights, sleepSummary } from "../lib/stats";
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

test("nights group bedtimes before and after midnight", () => {
  const list = nights([
    ev("2026-12-12T23:30", "2026-12-13T07:00"),
    ev("2026-12-14T00:30", "2026-12-14T04:00"),
    ev("2026-12-14T04:30", "2026-12-14T08:00"),
    ev("2026-12-14T13:00", "2026-12-14T13:30"),
  ]);
  assert.deepEqual(list.map((x) => [x.day, x.asleep, x.naps]), [
    [t("2026-12-13T00:00"), 450, 0],
    [t("2026-12-14T00:00"), 420, 30],
  ]);
  const s = sleepSummary(list, 480)!;
  assert.equal(fmtClock(s.bedtime), "00:00");
  assert.equal(s.debt, 60);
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

test("times and durations in many spellings", () => {
  const times: [string, number | null][] = [
    ["7:30", 450], ["7h30", 450], ["7h", 420], ["19:30:00", 1170], ["7:30 PM", 1170], ["7:30:00 PM", 1170],
    ["12:15 AM", 15], ["7h tối", 1140], ["07.30", 450], ["24:00", 0], ["", null], ["25:00", null],
  ];
  for (const [s, v] of times) assert.equal(parseTime(s), v, s);
  for (const [s, v] of [["1:30", 90], ["1h30", 90], ["1h 30m", 90], ["1.5h", 90], ["90 phút", 90], ["2 tiếng", 120], ["90", 90]] as const)
    assert.equal(parseDuration(s), v, s);
});

test("reads a Vietnamese sheet with blank dates, extra columns and quotes", () => {
  const rows = parseCsv(
    'Nhật ký,,,,,,\nNgày,Tên sự kiện,Thời gian bắt đầu,Thời gian kết thúc,Kéo dài bao lâu,Phân loại,Ghi chú\n13/12/2026,"Học ""toán"", lý",8:00,9:30,1:30,Học,khó\n,ngủ,23:30,7:00,,Ngủ,\n14/12/2026,code,10h,,90 phút,Code,\n,thiếu giờ,,,,Code,\n',
  );
  const layout = guessColumns(rows)!;
  const r = readRows(rows, layout.header, layout.columns, t("2026-12-14T12:00"));
  assert.equal(r.skipped, 1);
  assert.deepEqual(r.rows.map((x) => [x.title, x.start, x.end]), [
    ['Học "toán", lý', t("2026-12-13T08:00"), t("2026-12-13T09:30")],
    ["ngủ", t("2026-12-13T23:30"), t("2026-12-14T07:00")],
    ["code", t("2026-12-14T10:00"), t("2026-12-14T11:30")],
  ]);
  assert.deepEqual(r.rows[0].extra, [["Ghi chú", "khó"]]);
});

test("reads US dates with time in one column", () => {
  const rows = parseCsv("Activity,Start,End\nGym,12/13/2026 6:00 PM,12/13/2026 7:00 PM\nRun,12/5/2026 06:00,12/5/2026 07:00");
  const layout = guessColumns(rows)!;
  const r = readRows(rows, layout.header, layout.columns, t("2026-12-14T12:00"));
  assert.deepEqual(r.rows.map((x) => x.start), [t("2026-12-13T18:00"), t("2026-12-05T06:00")]);
});

test("only Google Sheets links are accepted", () => {
  assert.equal(sheetSource("https://docs.google.com/spreadsheets/d/abc_1/edit?gid=5#gid=5")!.csv, "https://docs.google.com/spreadsheets/d/abc_1/export?format=csv&gid=5");
  assert.equal(sheetSource("https://evil.com/spreadsheets/d/abc"), null);
  assert.equal(sheetSource("http://localhost/x"), null);
});
