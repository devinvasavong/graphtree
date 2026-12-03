/** Sign in with an emailed code. Only used in hosted mode. */
import { refusal } from "@/lib/guard";
import { createClient, hosted } from "@/lib/supabase";

const fail = (error: string, status: number) => Response.json({ error }, { status });

async function input(request: Request): Promise<{ email: string; code: string } | Response> {
  const reason = refusal(request.headers, process.env.GRAPH_TREE_ALLOWED_HOSTS);
  if (reason) return fail(reason, 403);
  if (!hosted()) return fail("Accounts are not turned on.", 404);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Send JSON.", 415);
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254) return fail("Enter an email address, such as name@example.com.", 400);
  return { email, code: typeof body.code === "string" ? body.code.replace(/\s/g, "") : "" };
}

/** Email a code. Creates the account the first time. */
export async function POST(request: Request) {
  const sent = await input(request);
  if (sent instanceof Response) return sent;
  const client = await createClient();
  const { error } = await client.auth.signInWithOtp({ email: sent.email });
  if (error?.status === 429) return fail("Too many codes requested. Wait a minute and try again.", 429);
  if (error) return fail("Unable to send a code. Try again shortly.", 502);
  return Response.json({});
}

/** Exchange the code for a session. */
export async function PUT(request: Request) {
  const sent = await input(request);
  if (sent instanceof Response) return sent;
  const client = await createClient();
  const { error } = await client.auth.verifyOtp({ email: sent.email, token: sent.code, type: "email" });
  if (error?.status === 429) return fail("Too many attempts. Wait a minute and try again.", 429);
  if (error) return fail("That code is wrong or has expired. Check it, or request a new one.", 401);
  return Response.json({});
}

export async function DELETE(request: Request) {
  const reason = refusal(request.headers, process.env.GRAPH_TREE_ALLOWED_HOSTS);
  if (reason) return fail(reason, 403);
  if (hosted()) await (await createClient()).auth.signOut({ scope: "local" });
  return new Response(null, { status: 204 });
}
