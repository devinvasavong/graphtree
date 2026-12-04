import assert from "node:assert/strict";
import { test } from "node:test";
import { browserRequest } from "./browser-store.ts";

const memory = () => {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
};
const data = { text: "a-->b", positions: {}, details: {} };

test("one project is kept, renamed and protected from stale saves", async () => {
  const storage = memory();
  const fresh = await browserRequest(storage, "GET").json();
  assert.equal(fresh.data, null);
  const put = (revision: number) => browserRequest(storage, "PUT", JSON.stringify({ id: fresh.id, data, revision }));
  assert.equal(put(0).status, 200);
  assert.equal(put(0).status, 409, "an older tab can't overwrite");
  assert.equal(put(1).status, 200);
  assert.equal(browserRequest(storage, "PATCH", JSON.stringify({ id: fresh.id, name: "Mine" })).status, 200);
  const kept = await browserRequest(storage, "GET").json();
  assert.deepEqual([kept.name, kept.data.text, kept.revision, kept.projects.length], ["Mine", "a-->b", 2, 1]);
});

test("a second project and deleting are refused", () => {
  assert.equal(browserRequest(memory(), "POST", "{}").status, 402);
  assert.equal(browserRequest(memory(), "DELETE", "{}").status, 409);
});

test("damaged or full storage fails without overwriting", () => {
  const damaged = memory();
  damaged.setItem("graph-tree:web", "{oops");
  assert.equal(browserRequest(damaged, "GET").status, 507);
  const full = { getItem: () => null, setItem: () => { throw new Error("full"); } };
  const id = "00000000-0000-4000-8000-000000000000";
  assert.equal(browserRequest(full, "PUT", JSON.stringify({ id, data, revision: 0 })).status, 507);
});
