/** SQLite storage for projects. Server only. */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DEFAULT_NAME, type Project, type ProjectInfo } from "./project.ts";

export type Stored = { id: string | null; name: string | null; data: Project | null; revision: number };
export const NOTHING: Stored = { id: null, name: null, data: null, revision: 0 };

export function openStore(file: string) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      data TEXT NOT NULL,
      revision INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS shares (
      project_id TEXT PRIMARY KEY,
      token TEXT NOT NULL UNIQUE
    ) STRICT;
  `);
  migrate(db);

  const list = db.prepare("SELECT id, name FROM projects ORDER BY created_at, rowid");
  const find = db.prepare("SELECT id, name, data, revision FROM projects WHERE id = ?");
  const latest = db.prepare("SELECT id, name, data, revision FROM projects ORDER BY updated_at DESC, rowid DESC LIMIT 1");
  const insert = db.prepare(
    "INSERT INTO projects (id, name, data, revision, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT (id) DO NOTHING",
  );
  const update = db.prepare(
    "UPDATE projects SET data = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?",
  );
  const rename = db.prepare("UPDATE projects SET name = ? WHERE id = ?");
  // The last project stays, so there is always one to open.
  const remove = db.prepare("DELETE FROM projects WHERE id = ? AND (SELECT count(*) FROM projects) > 1");

  const tokenOf = db.prepare("SELECT token FROM shares WHERE project_id = ?");
  const addShare = db.prepare(
    "INSERT INTO shares (project_id, token) SELECT id, ? FROM projects WHERE id = ? ON CONFLICT (project_id) DO NOTHING",
  );
  const dropShare = db.prepare("DELETE FROM shares WHERE project_id = ?");
  const byToken = db.prepare("SELECT p.name, p.data FROM shares s JOIN projects p ON p.id = s.project_id WHERE s.token = ?");

  const shareOf = (id: string) => (tokenOf.get(id) as { token: string } | undefined)?.token ?? null;

  return {
    shareOf,
    /** The project's link token, making it `fresh` if it has none. Null if there is no such project. */
    share(id: string, fresh: string): string | null {
      addShare.run(fresh, id);
      return shareOf(id);
    },
    unshare: (id: string) => void dropShare.run(id),
    shared(token: string): { name: string; data: Project } | null {
      const row = byToken.get(token) as { name: string; data: string } | undefined;
      return row ? { name: row.name, data: JSON.parse(row.data) } : null;
    },
    list: () => list.all().map((row) => ({ ...row }) as ProjectInfo),
    /** The asked-for project, or the most recently saved one if it is gone. */
    read(id?: string | null): Stored {
      const row = ((id && find.get(id)) || latest.get()) as
        | { id: string; name: string; data: string; revision: number }
        | undefined;
      return row ? { ...row, data: JSON.parse(row.data) } : NOTHING;
    },
    /**
     * Saves only if nobody else has saved since `revision`. Revision 0 creates the project.
     * Returns the new revision, or null.
     */
    write(id: string, data: Project, revision: number, name = DEFAULT_NAME): number | null {
      const json = JSON.stringify(data);
      const now = new Date().toISOString();
      const { changes } = revision === 0 ? insert.run(id, name, json, now, now) : update.run(json, now, id, revision);
      return changes ? revision + 1 : null;
    },
    rename: (id: string, name: string) => rename.run(name, id).changes > 0,
    remove(id: string) {
      const gone = remove.run(id).changes > 0;
      if (gone) dropShare.run(id);
      return gone;
    },
    close: () => db.close(),
  };
}

/**
 * Copies the single board of earlier versions into `projects`, once. The old table is left
 * as it was, so going back to an earlier version still finds the board.
 */
function migrate(db: DatabaseSync) {
  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  if (user_version >= 1) return;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'project'").get()) {
      db.prepare(
        `INSERT INTO projects (id, name, data, revision, created_at, updated_at)
         SELECT ?, ?, data, revision, updated_at, updated_at FROM project
         WHERE NOT EXISTS (SELECT 1 FROM projects)`,
      ).run(randomUUID(), DEFAULT_NAME);
    }
    db.exec("PRAGMA user_version = 1; COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
