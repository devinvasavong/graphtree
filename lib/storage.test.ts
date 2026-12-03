import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "./db.ts";
import { refusal } from "./guard.ts";
import { isProject } from "./project.ts";
import { createSaver } from "./saver.ts";

const project = (text: string) => ({ text, positions: {}, details: {} });

test("the store refuses to overwrite a newer revision", () => {
  const store = openStore(":memory:");
  assert.deepEqual(store.read(), { data: null, revision: 0 });
  assert.equal(store.write(project("a"), 0), 1);
  assert.equal(store.write(project("stale first save"), 0), null);
  assert.equal(store.write(project("b"), 1), 2);
  assert.equal(store.write(project("stale"), 1), null);
  assert.equal(store.read().data!.text, "b");
  store.close();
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
