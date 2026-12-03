import { join } from "node:path";
import { connection } from "next/server";
import { readBoard, writeBoard } from "@/lib/cloud-store";
import { openStore } from "@/lib/db";
import { refusal } from "@/lib/guard";
import { isProject } from "@/lib/project";
import { createClient, currentUser, hosted } from "@/lib/supabase";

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
  const headers = { "Cache-Control": "private, no-store" };
  if (!hosted()) return Response.json(getStore().read(), { headers });
  const client = await createClient();
  const user = await currentUser(client);
  if (!user) return fail("Sign in to see your board.", 401);
  return Response.json({ ...(await readBoard(client)), user }, { headers });
}

export async function PUT(request: Request) {
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Send JSON.", 415);

  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BYTES) return fail("The project is too large to save.", 413);
  let input: { data?: unknown; revision?: unknown; owner?: unknown };
  try {
    input = JSON.parse(body) ?? {};
  } catch {
    return fail("Send valid JSON.", 400);
  }
  const { data, revision, owner } = input;
  if (!isProject(data) || !Number.isInteger(revision)) return fail("That isn’t a project.", 400);

  let next: number | null;
  if (hosted()) {
    const client = await createClient();
    const user = await currentUser(client);
    // `owner` stops a stale tab from saving one account's board into another.
    if (!user || user.id !== owner) return fail("You’re signed out.", 401);
    next = await writeBoard(client, user.id, data, revision as number);
  } else next = getStore().write(data, revision as number);
  return next === null ? fail("The project changed somewhere else.", 409) : Response.json({ revision: next });
}
