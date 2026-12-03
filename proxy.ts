import type { NextRequest } from "next/server";
import { authorized } from "@/lib/auth";

/** Asks for GRAPH_TREE_PASSWORD, when set, before serving anything. */
export function proxy(request: NextRequest) {
  if (authorized(request.headers.get("authorization"), process.env.GRAPH_TREE_PASSWORD)) return;
  return new Response("Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Graph Tree", charset="UTF-8"' },
  });
}
