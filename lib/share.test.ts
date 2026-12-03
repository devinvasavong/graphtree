import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "./db.ts";
import { forViewers, isShareToken } from "./share.ts";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const entry = { id: "1", text: "secret", at: "2026-01-01" };
const project = {
  text: "flowchart LR\n  %% private note\n  x[X]",
  positions: {},
  details: { x: { description: "shown", comments: [entry], history: [entry], commentDraft: "secret" } },
};

test("viewers never get comments, history, drafts or notes", () => {
  const shown = forViewers(project);
  assert.doesNotMatch(JSON.stringify(shown), /secret|private note/);
  assert.equal(shown.details.x.description, "shown");
  assert.equal(project.details.x.comments.length, 1, "the original is untouched");
});

test("a link stays the same until turned off, and goes with its project", () => {
  const store = openStore(":memory:");
  store.write(A, project, 0, "Alpha");
  store.write(B, project, 0, "Beta");
  const first = "a".repeat(22);
  assert.equal(store.share(A, first), first);
  assert.equal(store.share(A, "b".repeat(22)), first);
  assert.equal(store.shared(first)!.name, "Alpha");
  store.unshare(A);
  assert.equal(store.shared(first), null);
  store.share(A, first);
  store.remove(A);
  assert.equal(store.shared(first), null);
  assert.equal(store.share("missing", first), null);
  assert.equal(isShareToken("short"), false);
  store.close();
});
