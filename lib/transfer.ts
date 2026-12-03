/** A project as a file, for moving it between installs. */
import type { Details, Entry, Subtask } from "./details.ts";
import { PRIORITY_LABEL, TYPE_LABEL } from "./details.ts";
import { isProject, projectName, type Project } from "./project.ts";

const FORMAT = 1;
/** Matches the largest project the server saves. */
export const MAX_FILE_BYTES = 5_000_000;

export const exportFile = (name: string, project: Project) =>
  JSON.stringify({ app: "graph-tree", format: FORMAT, name, project }, null, 2);

export const fileName = (name: string) =>
  `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "project"}.graphtree.json`;

const TEXT = ["description", "assignee", "reporter", "labels", "points", "sprint", "start", "due"] as const;

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === "object" && v !== null) : [];
const entries = (value: unknown) =>
  records(value).filter((e) => [e.id, e.text, e.at].every((v) => typeof v === "string")) as Entry[];

/** Files can be edited by hand, so only fields of the expected kind are kept. */
function clean(raw: Record<string, unknown>): Details {
  const details: Details = {};
  for (const key of TEXT) if (typeof raw[key] === "string") details[key] = raw[key];
  if (Object.hasOwn(TYPE_LABEL, String(raw.type))) details.type = raw.type as Details["type"];
  if (Object.hasOwn(PRIORITY_LABEL, String(raw.priority))) details.priority = raw.priority as Details["priority"];
  if (raw.subtasks !== undefined)
    details.subtasks = records(raw.subtasks).filter(
      (s) => typeof s.id === "string" && typeof s.text === "string" && typeof s.done === "boolean",
    ) as Subtask[];
  if (raw.comments !== undefined) details.comments = entries(raw.comments);
  if (raw.history !== undefined) details.history = entries(raw.history);
  return details;
}

/** The project in a file, or a sentence saying why it can't be used. */
export function importFile(contents: string): { name: string; project: Project } | string {
  let file;
  try {
    file = JSON.parse(contents);
  } catch {
    return "That file isn’t a Graph Tree export.";
  }
  if (file?.app !== "graph-tree") return "That file isn’t a Graph Tree export.";
  if (file.format !== FORMAT) return "That file is from a newer version of Graph Tree. Update, then import it.";
  if (!isProject(file.project)) return "That export is damaged and can’t be read.";
  const { text, positions, details, sprints } = file.project;
  return {
    name: projectName(file.name) ?? "Imported project",
    project: {
      text,
      positions,
      details: Object.fromEntries(Object.entries(details).map(([id, d]) => [id, clean(d as Record<string, unknown>)])),
      ...(sprints && { sprints }),
    },
  };
}
