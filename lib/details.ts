export type Priority = "highest" | "high" | "medium" | "low" | "lowest";
export type WorkType = "task" | "story" | "bug" | "epic";
export type Subtask = { id: string; text: string; done: boolean };
export type Entry = { id: string; text: string; at: string };

/** Everything about a task that the Mermaid text doesn't hold, keyed by task id. */
export type Details = {
  type?: WorkType;
  description?: string;
  assignee?: string;
  reporter?: string;
  priority?: Priority;
  labels?: string;
  points?: string;
  /** Id of the sprint it is planned in. */
  sprint?: string;
  /** YYYY-MM-DD */
  start?: string;
  due?: string;
  subtasks?: Subtask[];
  comments?: Entry[];
  commentDraft?: string;
  history?: Entry[];
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  highest: "Highest",
  high: "High",
  medium: "Medium",
  low: "Low",
  lowest: "Lowest",
};
export const TYPE_LABEL: Record<WorkType, string> = { task: "Task", story: "Story", bug: "Bug", epic: "Epic" };

export type Filters = { query: string; type: string; priority: string; assignee: string };
export const NO_FILTERS: Filters = { query: "", type: "", priority: "", assignee: "" };

export function matches(filters: Filters, id: string, title: string, details: Details = {}) {
  const query = filters.query.trim().toLowerCase();
  return (
    (!query || [id, title, details.labels ?? ""].some((v) => v.toLowerCase().includes(query))) &&
    (!filters.type || (details.type ?? "task") === filters.type) &&
    (!filters.priority || details.priority === filters.priority) &&
    (!filters.assignee || details.assignee?.trim() === filters.assignee)
  );
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]?.toUpperCase()).join("");

/** Formats a date-only value without shifting it across time zones. */
export function formatDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  const value = new Date(year, month - 1, date);
  if (Number.isNaN(value.getTime())) return day;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(value);
}

export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
