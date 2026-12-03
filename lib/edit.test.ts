import assert from "node:assert/strict";
import { test } from "node:test";
import { addLink, addTask, linkProblem, nextId, removeLink, removeTask, renameTask, setGroup } from "./edit.ts";
import { parseMermaid } from "./mermaid.ts";

const TEXT = `flowchart LR
    %% keep me
    a([Alpha]) --> b[Beta] --> c
    a & b --> d{Delta}
    style a fill:#fff
    class a done
    class b active
`;

const shape = (text: string) => {
  const g = parseMermaid(text);
  assert.deepEqual(g.errors, []);
  return {
    tasks: g.tasks.map((t) => `${t.id}:${t.label}`).sort(),
    links: g.links.map((l) => `${l.source}>${l.target}`).sort(),
    done: [...g.done],
    active: [...g.active],
  };
};

test("adding a task and a link", () => {
  const next = addLink(addTask(TEXT, "t1", 'Say "hi"'), "c", "t1");
  assert.ok(shape(next).tasks.includes("t1:Say 'hi'"));
  assert.ok(shape(next).links.includes("c>t1"));
  assert.equal(parseMermaid(addTask("", "t1", "First")).direction, "LR");
  assert.equal(nextId(["a", "t4", "t2"]), "t5");
});

test("removing a link keeps both tasks, their labels and unrelated lines", () => {
  const next = removeLink(TEXT, "b", "c");
  assert.deepEqual(shape(next).links, ["a>b", "a>d", "b>d"]);
  assert.deepEqual(shape(next).tasks, ["a:Alpha", "b:Beta", "c:c", "d:Delta"]);
  assert.match(next, /%% keep me/);
  assert.match(next, /a\(\["Alpha"\]\)/);
  assert.deepEqual(shape(next).active, ["b"]);
});

test("removing a task drops its links, marks and styles only", () => {
  const next = removeTask(TEXT, "a");
  assert.deepEqual(shape(next), {
    tasks: ["b:Beta", "c:c", "d:Delta"],
    links: ["b>c", "b>d"],
    done: [],
    active: ["b"],
  });
  assert.doesNotMatch(next, /style a/);
});

test("renaming changes the label in place, or declares one", () => {
  assert.ok(shape(renameTask(TEXT, "b", "Bee")).tasks.includes("b:Bee"));
  assert.ok(shape(renameTask(TEXT, "c", "Sea")).tasks.includes("c:Sea"));
  assert.equal(renameTask(TEXT, "b", "  "), TEXT);
});

test("links that would loop, repeat or self-reference are refused", () => {
  assert.match(linkProblem(TEXT, "c", "a")!, /loop/);
  assert.match(linkProblem(TEXT, "a", "b")!, /already blocks/);
  assert.match(linkProblem(TEXT, "a", "a")!, /itself/);
  assert.equal(linkProblem(TEXT, "c", "d"), null);
});

test("unlinking and deleting leave no repeated lone ids behind", () => {
  const base = `flowchart LR\n    idea([Pick]) --> scope[Scope]\n    t1["test"]\n`;
  let text = base;
  for (let i = 0; i < 3; i++) text = removeLink(addLink(text, "idea", "t1"), "idea", "t1");
  assert.equal(text, base);
  assert.equal(removeTask(addLink(base, "scope", "t1"), "t1"), `flowchart LR\n    idea([Pick]) --> scope[Scope]\n`);

  // A task named only in the removed link is kept, once.
  const only = removeLink("flowchart LR\n    a --> b\n    a --> c\n    c --> b\n", "a", "b");
  assert.deepEqual(shape(only).tasks, ["a:a", "b:b", "c:c"]);
  assert.doesNotMatch(only, /^\s*[ab]$/m);
  assert.deepEqual(shape(removeLink("flowchart LR\n    x --> y\n", "x", "y")).tasks, ["x:x", "y:y"]);
});

const groups = (text: string) => {
  const g = parseMermaid(text);
  assert.deepEqual(g.errors, []);
  const name = new Map(g.groups.map((x) => [x.id, x.label]));
  return Object.fromEntries(g.tasks.flatMap((t) => (t.group ? [[t.id, name.get(t.group)]] : [])));
};

const GROUPED = `flowchart LR
    subgraph web["Front end"]
        a[Alpha] --> b[Beta]
    end
    subgraph Backend
        c
    end
    b --> c --> d
`;

test("reading groups", () => {
  assert.deepEqual(groups(GROUPED), { a: "Front end", b: "Front end", c: "Backend" });
});

test("moving a task between groups keeps tasks and links", () => {
  for (const [id, name] of [["a", "Backend"], ["b", ""], ["c", "front end"], ["d", "QA"]]) {
    const next = setGroup(GROUPED, id, name);
    const expected: Record<string, string | undefined> = { ...groups(GROUPED), [id]: name === "front end" ? "Front end" : name };
    if (!name) delete expected[id];
    assert.deepEqual(groups(next), expected, next);
    assert.deepEqual(shape(next), shape(GROUPED), next);
  }
});

test("an emptied group disappears from the text", () => {
  assert.doesNotMatch(setGroup(GROUPED, "c", ""), /Backend/);
});

test("graph edits keep the other tasks in their group", () => {
  assert.deepEqual(groups(removeLink(GROUPED, "a", "b")), groups(GROUPED));
  assert.deepEqual(groups(removeTask(GROUPED, "a")), { b: "Front end", c: "Backend" });
});
