import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { openStore } from "./db.ts";
import { refusal } from "./guard.ts";
import { isProject } from "./project.ts";
import { createSaver } from "./saver.ts";

const project = (text: string) => ({ text, positions: {}, details: {} });

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

test("the store refuses to overwrite a newer revision", () => {
  const store = openStore(":memory:");
  assert.equal(store.read().data, null);
  assert.equal(store.write(A, project("a"), 0), 1);
  assert.equal(store.write(A, project("stale first save"), 0), null);
  assert.equal(store.write(A, project("b"), 1), 2);
  assert.equal(store.write(A, project("stale"), 1), null);
  assert.equal(store.read(A).data!.text, "b");
  store.close();
});

test("projects are separate, and the last one can't be deleted", () => {
  const store = openStore(":memory:");
  store.write(A, project("a"), 0, "Alpha");
  store.write(B, project("b"), 0, "Beta");
  assert.deepEqual(store.list(), [{ id: A, name: "Alpha" }, { id: B, name: "Beta" }]);
  assert.equal(store.read(A).data!.text, "a");
  assert.ok(store.rename(A, "Again"));
  assert.equal(store.read(A).name, "Again");
  assert.ok(store.remove(A));
  assert.equal(store.read(A).id, B);
  assert.equal(store.remove(B), false);
  store.close();
});

test("the single board of an earlier version becomes the first project, once", () => {
  const file = join(mkdtempSync(join(tmpdir(), "graph-tree-")), "old.db");
  const old = new DatabaseSync(file);
  old.exec("CREATE TABLE project (id INTEGER PRIMARY KEY, data TEXT, revision INTEGER, updated_at TEXT)");
  old.prepare("INSERT INTO project VALUES (1, ?, 7, '2026-01-01T00:00:00Z')").run(JSON.stringify(project("mine")));
  old.close();

  const store = openStore(file);
  const found = store.read();
  assert.deepEqual([found.name, found.data!.text, found.revision], ["My project", "mine", 7]);
  store.write(B, project("second"), 0);
  assert.ok(store.remove(found.id!));
  store.close();
  const again = openStore(file);
  assert.equal(again.list().length, 1);
  again.close();
});

test("only well-formed projects are accepted", () => {
  assert.ok(isProject(project("x")));
  for (const bad of [null, {}, { text: 1 }, { ...project("x"), positions: { a: { x: "1", y: 2 } } }])
    assert.equal(isProject(bad), false);
});

test("the API answers only local, same-origin requests", () => {
  const headers = (host: string, origin?: string) => new Headers({ host, ...(origin && { origin }) });
  assert.equal(refusal(headers("localhost:3000", "http://localhost:3000")), null);
  assert.equal(refusal(headers("127.0.0.1:3000")), null);
  assert.ok(refusal(headers("evil.example")));
  assert.ok(refusal(headers("localhost:3000", "https://evil.example")));
  assert.equal(refusal(headers("tasks.lan"), "tasks.lan"), null);
});

test("the saver sends only the newest data, keeps it after a failure and stops on conflict", async () => {
  const sent: [string, number][] = [];
  let mode: "ok" | "fail" | "conflict" = "fail";
  const seen: string[] = [];
  const saver = createSaver<string>({
    revision: 3,
    delay: 10_000,
    send: async (data, revision) => {
      sent.push([data, revision]);
      if (mode === "fail") throw new Error("offline");
      return mode === "conflict" ? "conflict" : { revision: revision + 1 };
    },
    onError: () => seen.push("error"),
    onConflict: () => seen.push("conflict"),
  });
  saver.push("a");
  saver.push("b");
  await saver.flush();
  assert.equal(saver.unsaved(), true);
  mode = "ok";
  await saver.flush();
  assert.equal(saver.unsaved(), false);
  mode = "conflict";
  saver.push("c");
  await saver.flush();
  saver.push("d");
  await saver.flush();
  assert.deepEqual(sent, [["b", 3], ["b", 3], ["c", 4]]);
  assert.deepEqual(seen, ["error", "conflict"]);
});

test("flush waits for a save already in flight, and a cancelled saver sends nothing", async () => {
  let finish = () => {};
  const sent: string[] = [];
  const saver = createSaver<string>({
    revision: 0,
    delay: 10_000,
    send: (data) => new Promise((resolve) => {
      sent.push(data);
      finish = () => resolve({ revision: 1 });
    }),
    onError: () => {},
    onConflict: () => {},
  });
  saver.push("a");
  const first = saver.flush();
  let waited = false;
  const second = saver.flush().then(() => (waited = true));
  await Promise.resolve();
  assert.equal(waited, false);
  finish();
  await Promise.all([first, second]);
  assert.equal(saver.unsaved(), false);
  saver.push("b");
  saver.cancel();
  await saver.flush();
  assert.deepEqual(sent, ["a"]);
});
