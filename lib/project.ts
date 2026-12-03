import type { Details } from "./details";
import type { Point } from "./geometry";

export type Project = {
  text: string;
  positions: Record<string, Point>;
  details: Record<string, Details>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function isProject(value: unknown): value is Project {
  return (
    isRecord(value) &&
    typeof value.text === "string" &&
    isRecord(value.details) &&
    Object.values(value.details).every(isRecord) &&
    isRecord(value.positions) &&
    Object.values(value.positions).every((p) => isRecord(p) && Number.isFinite(p.x) && Number.isFinite(p.y))
  );
}
