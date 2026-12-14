import { FIELDS, type Columns, type Field } from "./ai";
import { DAY, MIN } from "./time";

/** Turns a Google Sheets link into its CSV address. The host is always Google's. */
export function sheetSource(link: string): { id: string; csv: string } | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.hostname !== "docs.google.com") return null;
  const gid = (url.hash + "&" + url.search).match(/gid=(\d+)/)?.[1];
  const published = url.pathname.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/e\/([\w-]+)/)?.[1];
  const base = "https://docs.google.com/spreadsheets/d";
  if (published)
    return {
      id: `${published}:${gid ?? "0"}`,
      csv: `${base}/e/${published}/pub?output=csv${gid ? `&single=true&gid=${gid}` : ""}`,
    };
  const id = url.pathname.match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]+)/)?.[1];
  return id
    ? { id: `${id}:${gid ?? "0"}`, csv: `${base}/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}` }
    : null;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") {
      row.push(cell.trim());
      cell = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  return rows;
}

/** Lower case without diacritics: "Phân loại" -> "phan loai". */
export const plain = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();

// Most specific first: "thời gian bắt đầu" must not be taken for a duration.
const NAMES: [Field, RegExp][] = [
  ["start", /bat dau|\bstart|\bbegin|^from$|^tu$/],
  ["end", /ket thuc|\bend\b|\bfinish|^to$|^den$/],
  ["duration", /keo dai|bao lau|thoi luong|\bduration|\blength\b/],
  ["category", /phan loai|\bcategor|^loai|^type$|^nhom$/],
  ["date", /\bngay\b|\bdate\b|^day$/],
  ["title", /su kien|\bevent|\bactivit|hoat dong|\btitle|\btask|cong viec|noi dung|^name$|^ten/],
];

export const usable = (c: Columns) =>
  c.title !== undefined && c.start !== undefined && (c.end !== undefined || c.duration !== undefined);

export function guessColumns(rows: string[][]): { header: number; columns: Columns } | null {
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const columns: Columns = {};
    rows[r].forEach((cell, i) => {
      const name = plain(cell);
      const field = NAMES.find(([, re]) => re.test(name))?.[0];
      if (field && columns[field] === undefined) columns[field] = i;
    });
    if (usable(columns)) return { header: r, columns };
  }
  return null;
}

const NUMERIC = /(\d{1,4})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** 03/04 is ambiguous, so look at the whole column. Day first unless a row proves otherwise. */
export function monthFirst(cells: string[]): boolean {
  let first = false;
  for (const c of cells) {
    const m = c.match(NUMERIC);
    if (!m || m[1].length > 2) continue;
    if (+m[1] > 12) return false;
    if (+m[2] > 12) first = true;
  }
  return first;
}

/** Reads a date and returns it with the rest of the text. */
export function takeDate(text: string, mdy: boolean, now: number): { day: number; rest: string } | null {
  let y: number | undefined, m: number, d: number, found: string;
  const named = plain(text).match(/(\d{1,2})[ -]([a-z]{3})[a-z]*\.?,?[ -]?(\d{4})?|([a-z]{3})[a-z]* (\d{1,2})(?:,? (\d{4}))?/);
  const month = named ? MONTHS.indexOf(named[2] ?? named[4]) : -1;
  const n = text.match(NUMERIC);
  if (named && month >= 0) {
    [m, d, found] = [month + 1, +(named[1] ?? named[5]), named[0]];
    const year = named[3] ?? named[6];
    y = year ? +year : undefined;
  } else if (n) {
    found = n[0];
    if (n[1].length === 4) [y, m, d] = [+n[1], +n[2], +(n[3] ?? 1)];
    else {
      // "7.30" is a time, not 7 March.
      if (!n[3] && n[0].includes(".")) return null;
      [d, m] = mdy ? [+n[2], +n[1]] : [+n[1], +n[2]];
      if (n[3]) y = +n[3] < 100 ? 2000 + +n[3] : +n[3];
    }
  } else return null;
  const guessed = y === undefined;
  y ??= new Date(now).getUTCFullYear();
  let day = Date.UTC(y, m - 1, d);
  if (new Date(day).getUTCMonth() !== m - 1 || new Date(day).getUTCDate() !== d) return null;
  // "28/12" read in January belongs to last year.
  if (guessed && day > now + 60 * DAY) day = Date.UTC(y - 1, m - 1, d);
  const at = plain(text).indexOf(plain(found));
  return { day, rest: at < 0 ? "" : plain(text).slice(0, at) + " " + plain(text).slice(at + found.length) };
}

/** "7:30", "7h30", "19:30:00", "7 PM", "7h tối" -> minutes after midnight. */
export function parseTime(text: string): number | null {
  const s = plain(text);
  const m = s.match(/(\d{1,2})(?:\s*(?::|h|\.|gio)\s*(\d{1,2})?)?(?::\d{2})?\s*(am|pm|a\.m|p\.m|sa|ch|sang|chieu|toi|trua)?/);
  if (!m) return null;
  let h = +m[1];
  const min = +(m[2] ?? 0);
  const half = m[3];
  if (half && /^(pm|p\.m|ch|chieu|toi)/.test(half) && h < 12) h += 12;
  if (half && /^(am|a\.m|sa)/.test(half) && h === 12) h = 0;
  if (h === 24 && !min) h = 0;
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** "1:30", "1h30", "1.5h", "90 phút", "90" -> minutes. */
export function parseDuration(text: string): number | null {
  const s = plain(text).replace(",", ".");
  const clock = s.match(/^(\d+):(\d{2})(?::\d{2})?$/);
  if (clock) return +clock[1] * 60 + +clock[2];
  const h = s.match(/(\d+(?:\.\d+)?)\s*(?:h|gio|tieng)/);
  const m = s.match(/(\d+)\s*(?:m|p)/) ?? s.match(/(?:h|gio|tieng)[a-z]*\s*(\d+)/);
  if (h || m) return Math.round((h ? +h[1] * 60 : 0) + (m ? +m[1] : 0));
  return /^\d+$/.test(s) ? +s : null;
}

export type SheetRow = {
  title: string;
  start: number;
  end: number;
  category: string;
  extra: [string, string][];
};

export function readRows(
  rows: string[][],
  header: number,
  columns: Columns,
  now: number,
): { rows: SheetRow[]; skipped: number } {
  const body = rows.slice(header + 1);
  const names = header >= 0 ? rows[header] : [];
  const mapped = new Set(FIELDS.map((f) => columns[f]));
  const cell = (row: string[], f: Field) => (columns[f] === undefined ? "" : (row[columns[f]!] ?? ""));
  const mdy = monthFirst(body.map((r) => cell(r, columns.date === undefined ? "start" : "date")));

  const out: SheetRow[] = [];
  let skipped = 0;
  let day: number | null = null;
  for (const row of body) {
    if (!row.some(Boolean)) continue;
    const ownDate = takeDate(cell(row, "date"), mdy, now);
    // Merged or blank date cells repeat the date above them.
    if (ownDate) day = ownDate.day;
    const title = cell(row, "title");
    const from = takeDate(cell(row, "start"), mdy, now);
    const to = takeDate(cell(row, "end"), mdy, now);
    const startMin = parseTime(from?.rest ?? cell(row, "start"));
    const endMin = parseTime(to?.rest ?? cell(row, "end"));
    const length = parseDuration(cell(row, "duration"));
    const startDay: number | null = from?.day ?? day;
    if (from) day = from.day;
    if (!title && startMin === null) continue;
    if (!title || startMin === null || startDay === null || (endMin === null && !length)) {
      skipped++;
      continue;
    }
    const start = startDay + startMin * MIN;
    let end = endMin === null ? start + length! * MIN : (to?.day ?? startDay) + endMin * MIN;
    if (end <= start && !to) end += DAY;
    if (end <= start || end - start > 1.5 * DAY) {
      skipped++;
      continue;
    }
    const extra = row
      .map((v, i): [string, string] => [names[i] || `Column ${i + 1}`, v.slice(0, 500)])
      .filter(([, v], i) => v && !mapped.has(i))
      .slice(0, 20);
    out.push({ title: title.slice(0, 200), start, end, category: cell(row, "category"), extra });
  }
  return { rows: out, skipped };
}
