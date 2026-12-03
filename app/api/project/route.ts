import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { refusal } from "@/lib/guard";
import { DEFAULT_NAME, isProject, isProjectId, projectName } from "@/lib/project";
import { localStore } from "@/lib/store";

const MAX_BYTES = 5_000_000;

const fail = (error: string, status: number) => Response.json({ error }, { status });
const blocked = (request: Request) => refusal(request.headers, process.env.GRAPH_TREE_ALLOWED_HOSTS);

/** Checks shared by every change, then the JSON body. */
async function readInput(request: Request): Promise<Response | Record<string, unknown>> {
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Send JSON.", 415);
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BYTES) return fail("The project is too large to save.", 413);
  try {
    return JSON.parse(body) ?? {};
  } catch {
    return fail("Send valid JSON.", 400);
  }
}

export async function GET(request: Request) {
  // Read at request time, never at build time.
  await connection();
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  const store = localStore();
  const wanted = new URL(request.url).searchParams.get("id");
  const found = store.read(isProjectId(wanted) ? wanted : null);
  const projects = store.list();
  // With nothing saved yet, offer an id for the first project.
  const first = found.id ? {} : { id: randomUUID(), name: DEFAULT_NAME };
  return Response.json({ ...found, ...first, projects }, { headers: { "Cache-Control": "private, no-store" } });
}

/** Saves a project's contents. */
export async function PUT(request: Request) {
  const input = await readInput(request);
  if (input instanceof Response) return input;
  const { id, data, revision, name } = input;
  if (!isProjectId(id) || !isProject(data) || !Number.isInteger(revision)) return fail("That isn’t a project.", 400);
  const next = localStore().write(id, data, revision as number, projectName(name) ?? DEFAULT_NAME);
  return next === null ? fail("The project changed somewhere else.", 409) : Response.json({ revision: next });
}

/** Creates a project, empty unless it comes with contents (an import). */
export async function POST(request: Request) {
  const input = await readInput(request);
  if (input instanceof Response) return input;
  const name = projectName(input.name);
  if (!name) return fail("Give the project a name of up to 80 characters.", 400);
  const data = input.data ?? { text: "", positions: {}, details: {} };
  if (!isProject(data)) return fail("That isn’t a project.", 400);
  const id = randomUUID();
  localStore().write(id, data, 0, name);
  return Response.json({ id, name }, { status: 201 });
}

export async function PATCH(request: Request) {
  const input = await readInput(request);
  if (input instanceof Response) return input;
  const name = projectName(input.name);
  if (!isProjectId(input.id) || !name) return fail("Give the project a name of up to 80 characters.", 400);
  return localStore().rename(input.id, name) ? Response.json({ id: input.id, name }) : fail("That project no longer exists.", 404);
}

export async function DELETE(request: Request) {
  const input = await readInput(request);
  if (input instanceof Response) return input;
  if (!isProjectId(input.id)) return fail("Say which project to delete.", 400);
  return localStore().remove(input.id) ? new Response(null, { status: 204 }) : fail("That project can’t be deleted.", 409);
}
