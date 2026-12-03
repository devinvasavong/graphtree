import assert from "node:assert/strict";
import { test } from "node:test";
import { connector, frame, reveal, zoomAt, MAX_ZOOM } from "./geometry.ts";

const box = (x: number, y: number) => ({ x, y, width: 200, height: 100 });
const screen = { width: 1000, height: 600 };

test("zooming keeps the point under the cursor still", () => {
  const view = { x: 40, y: -20, k: 1 };
  const next = zoomAt(view, { x: 300, y: 200 }, 1.5);
  assert.equal((300 - next.x) / next.k, (300 - view.x) / view.k);
  assert.equal(zoomAt(view, { x: 0, y: 0 }, 100).k, MAX_ZOOM);
});

test("frame centers a small graph and holds a readable zoom on a long one", () => {
  assert.deepEqual(frame([box(0, 0)], screen, 0.8), { k: 1, x: 400, y: 250 });
  const long = frame([box(0, 0), box(5000, 0)], screen, 0.8, box(0, 0));
  assert.equal(long.k, 0.8);
  assert.equal(long.x, 48);
});

test("reveal only pans when the box is off screen", () => {
  const view = { x: 0, y: 0, k: 1 };
  assert.equal(reveal(view, box(100, 100), screen), view);
  assert.equal(reveal(view, box(2000, 100), screen).x, -1216);
});

test("connectors leave and enter on the sides that match the direction", () => {
  assert.match(connector(box(0, 0), box(300, 0), "LR").path, /^M200 50H250V50H300$/);
  assert.match(connector(box(0, 0), box(0, 300), "TB").path, /^M100 100V200H100V300$/);
  assert.match(connector(box(300, 0), box(0, 0), "RL").path, /^M300 50H250V50H200$/);
});
