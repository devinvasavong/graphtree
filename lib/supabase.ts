/**
 * Hosted mode: accounts and one private board per person, in Supabase. Server only.
 * Without these two variables the app stays in local mode (SQLite, no accounts).
 */
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const hosted = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);

/** Session cookies never need to be read by scripts: every Supabase call happens on the server. */
export const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  // Browsers treat http://localhost as secure, so production builds also work locally.
  secure: process.env.NODE_ENV === "production",
} as const;

export async function createClient() {
  const store = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => all.forEach(({ name, value, options }) => store.set(name, value, options)),
    },
  });
}

export type Client = Awaited<ReturnType<typeof createClient>>;

/** The signed-in user, from a verified token. */
export async function currentUser(client: Client): Promise<{ id: string; email: string } | null> {
  const { data } = await client.auth.getClaims();
  const claims = data?.claims;
  return claims?.sub ? { id: claims.sub, email: String(claims.email ?? "") } : null;
}
