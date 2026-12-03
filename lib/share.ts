/** What a read-only link may show. */
import type { Details } from "./details.ts";
import type { Project } from "./project.ts";

export const isShareToken = (value: unknown): value is string =>
  typeof value === "string" && /^[\w-]{22,64}$/.test(value);

/** Leaves out comments, drafts, history and the flowchart's private "%%" notes. */
export function forViewers(project: Project): Project {
  return {
    text: project.text.split("\n").filter((line) => !line.trim().startsWith("%%")).join("\n"),
    positions: project.positions,
    sprints: project.sprints ?? [],
    details: Object.fromEntries(
      Object.entries(project.details).map(([id, info]) => {
        const shown: Details = { ...info };
        delete shown.comments;
        delete shown.commentDraft;
        delete shown.history;
        return [id, shown];
      }),
    ),
  };
}
