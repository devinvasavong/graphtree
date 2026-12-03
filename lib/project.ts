import type { Details } from "./details";
import type { Point } from "./geometry";
import type { Sprint } from "./sprints.ts";

export type Project = {
  text: string;
  positions: Record<string, Point>;
  details: Record<string, Details>;
  sprints?: Sprint[];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSprint = (value: unknown) =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string" &&
  ["planned", "active", "done"].includes(value.state as string);

export function isProject(value: unknown): value is Project {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    (value.sprints === undefined || (Array.isArray(value.sprints) && value.sprints.every(isSprint))) &&
    isRecord(value.details) &&
    Object.values(value.details).every(isRecord) &&
    isRecord(value.positions) &&
    Object.values(value.positions).every((p) => isRecord(p) && Number.isFinite(p.x) && Number.isFinite(p.y))
  );
}

export type ProjectInfo = { id: string; name: string };
export const DEFAULT_NAME = "My project";

/** A trimmed project name, or null when it is missing or too long. */
export function projectName(value: unknown): string | null {
  const name = typeof value === "string" ? value.trim() : "";
  return name && name.length <= 80 ? name : null;
}

export const isProjectId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
