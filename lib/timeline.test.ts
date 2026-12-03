import assert from "node:assert/strict";
import { test } from "node:test";
import { conflicts, fromDay, spanOf, toDay, visibleRange, weekday } from "./timeline.ts";

test("days round-trip and know their weekday", () => {
  assert.equal(fromDay(toDay("2026-03-08")! + 1), "2026-03-09");
  assert.equal(weekday(toDay("2026-12-07")!), 0);
  assert.equal(weekday(toDay("2026-12-03")!), 3);
  assert.equal(toDay("soon"), null);
});

test("a single date makes a one-day span, and an end before the start is ignored", () => {
  const day = toDay("2026-05-01")!;
  assert.deepEqual(spanOf({ due: "2026-05-01" }), { start: day, end: day });
  assert.deepEqual(spanOf({ start: "2026-05-01", due: "2026-04-01" }), { start: day, end: day });
  assert.equal(spanOf({}), null);
});

test("the range covers whole weeks and stays bounded", () => {
  const today = toDay("2026-12-03")!;
  const range = visibleRange([{ start: today - 30, end: today + 90 }], today);
  assert.equal(weekday(range.start), 0);
  assert.equal(weekday(range.end), 6);
  assert.ok(range.start <= today - 30 && range.end >= today + 90);
  assert.ok(visibleRange([{ start: toDay("0206-01-01")!, end: today }], today).end - toDay("0206-01-01")! < 1200);
});

test("starting before a blocker ends is a conflict", () => {
  const links = [{ source: "a", target: "c" }, { source: "b", target: "c" }];
  const details = { a: { start: "2026-01-01", due: "2026-01-05" }, b: { due: "2026-01-09" }, c: { start: "2026-01-04" } };
  assert.deepEqual([...conflicts(links, details)], [["c", "b"]]);
  assert.equal(conflicts(links, { ...details, c: { start: "2026-01-10" } }).size, 0);
});
