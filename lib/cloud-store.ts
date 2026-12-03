/** The signed-in person's board. Row level security limits every query to their own row. */
import type { Stored } from "./db.ts";
import type { Project } from "./project.ts";
import type { Client } from "./supabase.ts";

export async function readBoard(client: Client): Promise<Stored> {
  const { data, error } = await client.from("boards").select("data, revision").maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { data: data.data as Project, revision: data.revision } : { data: null, revision: 0 };
}

/** Same contract as the SQLite store: the new revision, or null if someone saved first. */
export async function writeBoard(client: Client, owner: string, data: Project, revision: number): Promise<number | null> {
  if (revision === 0) {
    const { error } = await client.from("boards").insert({ data });
    if (error?.code === "23505") return null;
    if (error) throw new Error(error.message);
    return 1;
  }
  const { data: rows, error } = await client
    .from("boards")
    .update({ data, revision: revision + 1, updated_at: new Date().toISOString() })
    .eq("owner_id", owner)
    .eq("revision", revision)
    .select("revision");
  if (error) throw new Error(error.message);
  return rows.length ? revision + 1 : null;
}
