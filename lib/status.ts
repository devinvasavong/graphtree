import type { ParsedGraph } from "./mermaid.ts";

export type Status = "todo" | "progress" | "done" | "blocked";
export type Stage = "todo" | "progress" | "done";

export const STATUS_LABEL: Record<Status, string> = {
  todo: "To do",
  progress: "In progress",
  done: "Done",
  blocked: "Blocked",
};

/**
 * A task can start once every task blocking it is done. Done and in-progress marks
 * only count while that holds, so reopening a task re-blocks everything after it.
 * Tasks in a dependency loop can never start.
 */
export function resolveStatus({ tasks, links, done, active }: ParsedGraph) {
  const parents = new Map<string, string[]>(tasks.map((t) => [t.id, []]));
  const children = new Map<string, string[]>(tasks.map((t) => [t.id, []]));
  for (const { source, target } of links) {
    parents.get(target)!.push(source);
    children.get(source)!.push(target);
  }

  const status = new Map<string, Status>();
  const waiting = new Map(tasks.map((t) => [t.id, parents.get(t.id)!.length]));
  const queue = tasks.filter((t) => !waiting.get(t.id)).map((t) => t.id);
  // Topological order: every parent is settled before its child.
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    const open = parents.get(id)!.every((p) => status.get(p) === "done");
    status.set(id, !open ? "blocked" : done.has(id) ? "done" : active.has(id) ? "progress" : "todo");
    for (const child of children.get(id)!) {
      waiting.set(child, waiting.get(child)! - 1);
      if (!waiting.get(child)) queue.push(child);
    }
  }

  const looped = tasks.filter((t) => !status.has(t.id)).map((t) => t.id);
  for (const id of looped) status.set(id, "blocked");

  const blockers = new Map(
    tasks.map((t) => [t.id, parents.get(t.id)!.filter((p) => status.get(p) !== "done")]),
  );
  return { status, blockers, looped };
}
