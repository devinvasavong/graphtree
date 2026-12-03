/** Date math for the timeline. A day is a whole number, so time zones and clock changes can't shift it. */
import type { Details } from "./details.ts";
import type { Link } from "./mermaid.ts";

export type Span = { start: number; end: number };
const MS = 86_400_000;

export function toDay(value: string | undefined): number | null {
  const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  return found ? Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3])) / MS : null;
}

export const fromDay = (day: number) => new Date(day * MS).toISOString().slice(0, 10);

/** 0 is Monday. Day 0, 1 January 1970, was a Thursday. */
export const weekday = (day: number) => (((day + 3) % 7) + 7) % 7;

/** A task with one date lasts that day. */
export function spanOf(details: Details | undefined): Span | null {
  const start = toDay(details?.start);
  const end = toDay(details?.due);
  const first = start ?? end;
  return first === null ? null : { start: first, end: Math.max(first, end ?? first) };
}

/** Whole weeks around everything scheduled, with room to plan ahead. */
export function visibleRange(spans: Span[], today: number): Span {
  const first = Math.min(today, ...spans.map((s) => s.start)) - 7;
  const last = Math.max(today + 56, ...spans.map((s) => s.end + 21));
  const start = first - weekday(first);
  // A mistyped year would otherwise draw thousands of columns.
  return { start, end: Math.min(last + 6 - weekday(last), start + 1100) };
}

/** Tasks scheduled to start before something that blocks them has ended, with the latest such blocker. */
export function conflicts(links: Link[], details: Record<string, Details>): Map<string, string> {
  const found = new Map<string, { blocker: string; end: number }>();
  for (const { source, target } of links) {
    const before = spanOf(details[source]);
    const after = spanOf(details[target]);
    if (!before || !after || after.start > before.end) continue;
    if (before.end > (found.get(target)?.end ?? -Infinity)) found.set(target, { blocker: source, end: before.end });
  }
  return new Map([...found].map(([task, { blocker }]) => [task, blocker]));
}
