import { join } from "node:path";
import { connection } from "next/server";
import { openStore } from "@/lib/db";
import { refusal } from "@/lib/guard";
import { isProject } from "@/lib/project";

const MAX_BYTES = 5_000_000;

let store: ReturnType<typeof openStore> | undefined;
const getStore = () =>
  (store ??= openStore(process.env.GRAPH_TREE_DB ?? join(process.cwd(), "data", "graph-tree.db")));

const fail = (error: string, status: number) => Response.json({ error }, { status });
const blocked = (request: Request) => refusal(request.headers, process.env.GRAPH_TREE_ALLOWED_HOSTS);

export async function GET(request: Request) {
  // Read at request time, never at build time.
  await connection();
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  return Response.json(getStore().read(), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Send JSON.", 415);

  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BYTES) return fail("The project is too large to save.", 413);
  let input: { data?: unknown; revision?: unknown };
  try {
    input = JSON.parse(body) ?? {};
  } catch {
    return fail("Send valid JSON.", 400);
  }
  const { data, revision } = input;
  if (!isProject(data) || !Number.isInteger(revision)) return fail("That isn’t a project.", 400);

  const next = getStore().write(data, revision as number);
  return next === null ? fail("The project changed somewhere else.", 409) : Response.json({ revision: next });
}
