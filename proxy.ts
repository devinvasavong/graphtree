import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authorized } from "@/lib/auth";
import { COOKIE_OPTIONS, hosted } from "@/lib/supabase";

/** Asks for GRAPH_TREE_PASSWORD, when set, and keeps hosted sessions fresh. */
export async function proxy(request: NextRequest) {
  if (!authorized(request.headers.get("authorization"), process.env.GRAPH_TREE_PASSWORD))
    return new Response("Password required.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Graph Tree", charset="UTF-8"' },
    });
  if (!hosted() || !request.nextUrl.pathname.startsWith("/api/")) return;

  // Route handlers read the refreshed token from the request; the browser gets it from the response.
  let response = NextResponse.next({ request });
  const client = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(all, headers) {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  await client.auth.getClaims();
  return response;
}
