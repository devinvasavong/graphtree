import assert from "node:assert/strict";
import { test } from "node:test";
import { isProject, type Project } from "./project.ts";
import { addSprint, assignSprint, completeSprint, removeSprint, startSprint } from "./sprints.ts";

const empty: Project = { text: "", positions: {}, details: {} };

test("sprints are numbered, and only one runs at a time", () => {
  let p = addSprint(addSprint(empty, "a"), "b");
  assert.deepEqual(p.sprints!.map((s) => s.name), ["Sprint 1", "Sprint 2"]);
  p = startSprint(p, "a", "2026-01-05");
  assert.equal(p.sprints![0].start, "2026-01-05");
  assert.equal(startSprint(p, "b", "2026-01-06"), p);
  assert.ok(isProject(p));
});

test("completing keeps finished tasks and returns the rest to the backlog", () => {
  let p = startSprint(addSprint(empty, "a"), "a", "2026-01-05");
  p = assignSprint(assignSprint(p, "x", "a"), "y", "a");
  p = completeSprint(p, "a", new Set(["x"]), "2026-01-19");
  assert.deepEqual([p.details.x.sprint, p.details.y.sprint, p.sprints![0].state], ["a", undefined, "done"]);
});

test("deleting a sprint returns its tasks, and bad sprints are rejected", () => {
  const p = removeSprint(assignSprint(addSprint(empty, "a"), "x", "a"), "a");
  assert.deepEqual([p.sprints, p.details.x.sprint], [[], undefined]);
  assert.equal(isProject({ ...empty, sprints: [{ id: "a" }] }), false);
  assert.equal(isProject({ ...empty, sprints: {} }), false);
});
