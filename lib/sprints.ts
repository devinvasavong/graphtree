/** Sprint changes as pure functions of the project. A task's sprint is kept in its details. */
import type { Details } from "./details.ts";
import type { Project } from "./project.ts";

export type SprintState = "planned" | "active" | "done";
export type Sprint = { id: string; name: string; state: SprintState; start?: string; end?: string; goal?: string };

const list = (project: Project) => project.sprints ?? [];

export function addSprint(project: Project, id: string): Project {
  // One past the highest number used, so a deleted sprint's name isn't handed out twice in a row.
  const highest = Math.max(0, ...list(project).map((s) => Number(/^Sprint (\d+)$/.exec(s.name)?.[1] ?? 0)));
  return { ...project, sprints: [...list(project), { id, name: `Sprint ${highest + 1}`, state: "planned" }] };
}

export const updateSprint = (project: Project, id: string, change: Partial<Omit<Sprint, "id">>): Project => ({
  ...project,
  sprints: list(project).map((s) => (s.id === id ? { ...s, ...change } : s)),
});

/** Only one sprint runs at a time. */
export function startSprint(project: Project, id: string, today: string): Project {
  if (list(project).some((s) => s.state === "active")) return project;
  const sprint = list(project).find((s) => s.id === id);
  return sprint ? updateSprint(project, id, { state: "active", start: sprint.start || today }) : project;
}

/** Puts a task in a sprint, or in the backlog when `sprint` is empty. */
export function assignSprint(project: Project, task: string, sprint: string): Project {
  const info = project.details[task] ?? {};
  return { ...project, details: { ...project.details, [task]: sprint ? { ...info, sprint } : withoutSprint(info) } };
}

function withoutSprint(info: Details): Details {
  const copy = { ...info };
  delete copy.sprint;
  return copy;
}

const release = (project: Project, id: string, keep: (task: string) => boolean): Project => ({
  ...project,
  details: Object.fromEntries(
    Object.entries(project.details).map(([task, info]) => [
      task,
      info.sprint !== id || keep(task) ? info : withoutSprint(info),
    ]),
  ),
});

/** Finished tasks stay with the sprint; the rest go back to the backlog. */
export const completeSprint = (project: Project, id: string, done: Set<string>, today: string): Project =>
  updateSprint(release(project, id, (task) => done.has(task)), id, { state: "done", end: today });

export function removeSprint(project: Project, id: string): Project {
  const next = release(project, id, () => false);
  return { ...next, sprints: list(next).filter((s) => s.id !== id) };
}
