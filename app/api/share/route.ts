/** Read-only links. A link opens one project without comments, history or notes. */
import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { refusal } from "@/lib/guard";
import { isProjectId } from "@/lib/project";
import { forViewers, isShareToken } from "@/lib/share";
import { localStore } from "@/lib/store";

const headers = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });
const blocked = (request: Request) => refusal(request.headers, process.env.GRAPH_TREE_ALLOWED_HOSTS);

export async function GET(request: Request) {
  await connection();
  const reason = blocked(request);
  if (reason) return fail(reason, 403);

  // The token travels in a header, so it doesn't end up in access logs.
  const token = request.headers.get("x-share-token");
  if (token !== null) {
    const found = isShareToken(token) ? localStore().shared(token) : null;
    if (!found) return fail("This link has been turned off or is incomplete.", 404);
    return Response.json({ name: found.name, data: forViewers(found.data) }, { headers });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!isProjectId(id)) return fail("Say which project.", 400);
  return Response.json({ token: localStore().shareOf(id) }, { headers });
}

/** Turns the link on (returning the existing one if there is one) or off. */
async function change(request: Request, on: boolean) {
  const reason = blocked(request);
  if (reason) return fail(reason, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Send JSON.", 415);
  const { id } = (await request.json().catch(() => null)) ?? {};
  if (!isProjectId(id)) return fail("Say which project.", 400);
  if (!on) {
    localStore().unshare(id);
    return new Response(null, { status: 204 });
  }
  const token = localStore().share(id, randomBytes(16).toString("base64url"));
  return token === null ? fail("That project no longer exists.", 404) : Response.json({ token }, { headers });
}

export const POST = (request: Request) => change(request, true);
export const DELETE = (request: Request) => change(request, false);
