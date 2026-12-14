import { HttpError } from "./api";
import { MIN } from "./time";

export function validTitle(v: unknown): string {
  if (typeof v !== "string" || !v.trim()) throw new HttpError(400, "Please enter a name.");
  return v.trim().slice(0, 200);
}

export function validRange(start: unknown, end: unknown) {
  if (
    !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
    (start as number) % MIN || (end as number) % MIN
  )
    throw new HttpError(400, "Invalid time.");
  const length = ((end as number) - (start as number)) / MIN;
  if (length <= 0) throw new HttpError(400, "The end must be after the start.");
  if (length > 2160) throw new HttpError(400, "An event can last at most 36 hours.");
  return { start: start as number, end: end as number };
}
