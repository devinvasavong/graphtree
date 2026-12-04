/** The website's stand-in for /api/project: one project, kept in this browser. */
import { DEFAULT_NAME, isProject, isProjectId, projectName, type Project } from "./project.ts";

const KEY = "graph-tree:web";

type Saved = { id: string; name: string; data: Project; revision: number };
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };

const reply = (body: unknown, status = 200) => Response.json(body, { status });
const fail = (error: string, status: number) => reply({ error }, status);

function read(storage: Storage): Saved | null {
  const raw = storage.getItem(KEY);
  if (raw === null) return null;
  const saved = JSON.parse(raw) as Saved;
  // Refusing beats starting over, which would overwrite what is there.
  if (!isProjectId(saved?.id) || !isProject(saved.data)) throw new Error("The saved project is damaged.");
  return saved;
}

/** Answers the same requests as the server route, with the same status codes. */
export function browserRequest(storage: Storage, method: string, body?: string): Response {
  try {
    const saved = read(storage);
    const keep = (next: Saved) => storage.setItem(KEY, JSON.stringify(next));
    if (method === "GET") {
      if (saved) return reply({ ...saved, projects: [{ id: saved.id, name: saved.name }] });
      return reply({ id: crypto.randomUUID(), name: DEFAULT_NAME, data: null, revision: 0, projects: [] });
    }
    // A second project is part of the paid plan.
    if (method === "POST") return fail("The free version holds one project.", 402);
    const input = JSON.parse(body ?? "{}");
    if (method === "PUT") {
      if (!isProjectId(input.id) || !isProject(input.data)) return fail("That isn’t a project.", 400);
      // Another tab saved first.
      if (saved ? saved.id !== input.id || saved.revision !== input.revision : input.revision !== 0)
        return fail("The project changed somewhere else.", 409);
      const revision = input.revision + 1;
      keep({ id: input.id, name: saved?.name ?? projectName(input.name) ?? DEFAULT_NAME, data: input.data, revision });
      return reply({ revision });
    }
    if (method === "PATCH") {
      const name = projectName(input.name);
      if (!saved || saved.id !== input.id || !name) return fail("Unable to rename the project.", 400);
      keep({ ...saved, name });
      return reply({ id: saved.id, name });
    }
    return fail("The last project stays.", 409);
  } catch (error) {
    // Storage that is full or blocked, or a damaged entry.
    return fail(error instanceof Error ? error.message : "Unable to use this browser’s storage.", 507);
  }
}
