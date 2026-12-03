import assert from "node:assert/strict";
import { test } from "node:test";
import { exportFile, fileName, importFile } from "./transfer.ts";

const project = {
  text: "flowchart LR\n  x[X]",
  positions: { x: { x: 1, y: 2 } },
  details: { x: { description: "d", priority: "high" as const, comments: [{ id: "1", text: "c", at: "2026-01-01" }] } },
  sprints: [{ id: "s", name: "Sprint 1", state: "planned" as const }],
};

test("an export imports unchanged", () => {
  assert.deepEqual(importFile(exportFile("Alpha", project)), { name: "Alpha", project });
});

test("unusable files say why", () => {
  assert.match(importFile("nope") as string, /isn’t a Graph Tree export/);
  assert.match(importFile("{}") as string, /isn’t a Graph Tree export/);
  assert.match(importFile('{"app":"graph-tree","format":2}') as string, /newer version/);
  assert.match(importFile('{"app":"graph-tree","format":1,"project":{}}') as string, /damaged/);
});

test("fields of the wrong kind are dropped", () => {
  const bad = { ...project, details: { x: { labels: 5, priority: "toString", comments: "no", subtasks: [null, { id: 1 }] } } };
  const read = importFile(JSON.stringify({ app: "graph-tree", format: 1, project: bad }));
  assert.ok(typeof read !== "string");
  assert.deepEqual(read.project.details.x, { comments: [], subtasks: [] });
  assert.equal(read.name, "Imported project");
});

test("file names are safe", () => {
  assert.equal(fileName("My / Project!"), "my-project.graphtree.json");
  assert.equal(fileName("///"), "project.graphtree.json");
});
