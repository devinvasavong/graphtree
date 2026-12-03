import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMermaid, writeMarks } from "./mermaid.ts";
import { SAMPLE, SAMPLE_DETAILS } from "./sample.ts";
import { resolveStatus } from "./status.ts";

const ids = (text: string) => parseMermaid(text).tasks.map((t) => t.id);
const pairs = (text: string) => parseMermaid(text).links.map((l) => `${l.source}>${l.target}`);

test("sample parses cleanly", () => {
  const graph = parseMermaid(SAMPLE);
  assert.deepEqual(graph.errors, []);
  assert.equal(graph.direction, "LR");
  assert.equal(graph.tasks.length, 6);
  assert.equal(graph.links.length, 6);
  assert.deepEqual(Object.keys(SAMPLE_DETAILS).sort(), graph.tasks.map((t) => t.id).sort(), "every step is explained");
  const { status } = resolveStatus(graph);
  assert.deepEqual([...status.values()].filter((s) => s === "todo").length, 1, "only the first step is open");
});

test("chains, groups, arrow styles and edge labels", () => {
  assert.deepEqual(pairs("A-->B-->C"), ["A>B", "B>C"]);
  assert.deepEqual(pairs("A & B --> C"), ["A>C", "B>C"]);
  for (const arrow of ["---", "-.->", "==>", "-->|yes|", "-- yes -->", "-. yes .->"])
    assert.deepEqual(pairs(`A ${arrow} B`), ["A>B"], arrow);
  assert.equal(parseMermaid("A -- yes --> B").links[0].label, "yes");
});

test("shapes, quoted labels, hyphenated ids, fences and ignored directives", () => {
  const graph = parseMermaid('```mermaid\ngraph TD;\nsubgraph x\n a-1(("One; (1)")) --> b{Two?};\nend\nstyle b fill:#fff\n```');
  assert.deepEqual(graph.errors, []);
  assert.deepEqual(graph.tasks.map((t) => t.label), ["One; (1)", "Two?"]);
});

test("a bad line is reported and adds nothing", () => {
  assert.deepEqual(ids("A --> B\nC -->\nD[oops"), ["A", "B"]);
  assert.deepEqual(parseMermaid("A --> B\nC -->\nD[oops").errors.map((e) => e.line), [2, 3]);
});

test("unblocking waits for every prerequisite and re-locks downstream", () => {
  const state = (done: string) => {
    const { status } = resolveStatus(parseMermaid(`A & B --> C --> D\n${done}`));
    return ["A", "B", "C", "D"].map((id) => status.get(id));
  };
  assert.deepEqual(state("class A done"), ["done", "todo", "blocked", "blocked"]);
  assert.deepEqual(state("class A,B done"), ["done", "done", "todo", "blocked"]);
  assert.deepEqual(state("class B,C done"), ["todo", "done", "blocked", "blocked"]);
});

test("loops stay blocked", () => {
  assert.deepEqual(resolveStatus(parseMermaid("A-->B-->A\nC")).looped, ["A", "B"]);
});

test("writeMarks round-trips", () => {
  for (const text of ["A:::done --> B; class B done", "```mermaid\nA-->B\n```", "A-->B\nclass A active"]) {
    const next = writeMarks(text, ["B"], ["A"]);
    assert.deepEqual([...parseMermaid(next).done], ["B"], next);
    assert.deepEqual([...parseMermaid(next).active], ["A"], next);
    assert.deepEqual(parseMermaid(next).errors, []);
    assert.deepEqual([...parseMermaid(writeMarks(next, [], [])).done], []);
  }
});

test("another kind of diagram is named once and read as no tasks", () => {
  const sequence = "%% note\n```mermaid\nsequenceDiagram\n    Alice->>John: Hello\n    John-->>Alice: Great!\n";
  const graph = parseMermaid(sequence);
  assert.equal(graph.unsupported, "sequence diagram");
  assert.deepEqual([graph.tasks, graph.links, graph.errors], [[], [], []]);
  assert.equal(parseMermaid("---\ntitle: x\n---\nerDiagram\n").unsupported, "entity relationship diagram");
  assert.equal(parseMermaid("pie title Pets\n").unsupported, "pie chart");
  // Tasks that merely share a diagram's name are still a flowchart.
  for (const text of ["pie --> b", "timeline[Plan it]", "flowchart LR\n    gantt --> b"])
    assert.equal(parseMermaid(text).unsupported, undefined, text);
});
