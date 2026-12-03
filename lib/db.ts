/** SQLite storage for the project. Server only. */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Project } from "./project.ts";

export type Stored = { data: Project | null; revision: number };

export function openStore(file: string) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS project (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL,
      revision INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
  `);
  const select = db.prepare("SELECT data, revision FROM project WHERE id = 1");
  const insert = db.prepare(
    "INSERT INTO project (id, data, revision, updated_at) VALUES (1, ?, 1, ?) ON CONFLICT (id) DO NOTHING",
  );
  const update = db.prepare(
    "UPDATE project SET data = ?, revision = revision + 1, updated_at = ? WHERE id = 1 AND revision = ?",
  );

  return {
    read(): Stored {
      const row = select.get() as { data: string; revision: number } | undefined;
      return row ? { data: JSON.parse(row.data), revision: row.revision } : { data: null, revision: 0 };
    },
    /** Saves only if nobody else has saved since `revision`. Returns the new revision, or null. */
    write(data: Project, revision: number): number | null {
      const json = JSON.stringify(data);
      const now = new Date().toISOString();
      const { changes } = revision === 0 ? insert.run(json, now) : update.run(json, now, revision);
      return changes ? revision + 1 : null;
    },
    close: () => db.close(),
  };
}
