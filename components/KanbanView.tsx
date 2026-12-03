"use client";

import { Add01Icon, Calendar03Icon, MoreHorizontalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { formatDay, TYPE_LABEL, type Details } from "@/lib/details";
import type { ParsedGraph, Task } from "@/lib/mermaid";
import { STATUS_LABEL, type Stage, type Status } from "@/lib/status";
import { Avatar, PriorityIcon, TypeIcon } from "./Badges";
import { Icon } from "./Icon";
import { Lozenge } from "./Lozenge";
import { Menu } from "./Menu";

export type Group = "none" | "assignee" | "type" | "group";
export type NewTask = { stage: Stage; details: Details; group?: string };

type Props = {
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Record<string, Details>;
  visible: Set<string>;
  group: Group;
  onStage: (id: string, stage: Stage) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: (label: string, task: NewTask) => void;
};

const COLUMNS = ["todo", "progress", "done"] as const;
type Lane = { key: string; name: string; tasks: Task[]; details: Details; group?: string };

/** Swimlanes for the chosen grouping. */
function lanes(tasks: Task[], group: Group, details: Record<string, Details>, groups: ParsedGraph["groups"]): Lane[] {
  if (group === "none") return [{ key: "all", name: "", tasks, details: {} }];
  const found = new Map<string, Lane>();
  for (const task of tasks) {
    const info = details[task.id] ?? {};
    const named = groups.find((g) => g.id === task.group)?.label;
    const key = group === "group" ? (named ?? "") : group === "type" ? (info.type ?? "task") : (info.assignee?.trim() ?? "");
    const lane: Lane = found.get(key) ?? (group === "group" ? { key, name: key || "No group", tasks: [], details: {}, group: key } : {
      key,
      name: group === "type" ? TYPE_LABEL[info.type ?? "task"] : key || "Unassigned",
      tasks: [],
      details: group === "type" ? { type: info.type ?? "task" } : { assignee: key },
    });
    lane.tasks.push(task);
    found.set(key, lane);
  }
  // Unassigned and "No group" go last.
  return [...found.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || a.name.localeCompare(b.name));
}

export function KanbanView(props: Props) {
  const { graph, details, visible, group } = props;
  const shown = graph.tasks.filter((t) => visible.has(t.id));
  const all = lanes(shown, group, details, graph.groups);

  return (
    <div className="board">
      {all.length === 0 && <Columns {...props} lane={{ key: "all", name: "", tasks: [], details: {} }} />}
      {all.map((lane) =>
        group === "none" ? (
          <Columns key={lane.key} {...props} lane={lane} />
        ) : (
          <details key={`${group}-${lane.key}`} className="lane" open>
            <summary>
              {lane.name} <span className="count">{lane.tasks.length}</span>
            </summary>
            <Columns {...props} lane={lane} />
          </details>
        ),
      )}
    </div>
  );
}

function Columns({ lane, status, details, onStage, onOpen, onDelete, onAdd }: Props & { lane: Lane }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [adding, setAdding] = useState<Stage | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; task: Task } | null>(null);

  // Blocked work waits in To do, flagged by its status.
  const columnOf = (id: string): Stage => {
    const state = status.get(id)!;
    return state === "blocked" ? "todo" : state;
  };

  return (
    <div className="columns">
      {COLUMNS.map((column) => {
        const tasks = lane.tasks.filter((t) => columnOf(t.id) === column);
        const headingId = `column-${lane.key}-${column}`;
        return (
          <section
            key={column}
            className={`column${over === column ? " column-over" : ""}`}
            aria-labelledby={headingId}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              setOver(column);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (dragging) onStage(dragging, column);
              setDragging(null);
              setOver(null);
            }}
          >
            <h2 id={headingId}>
              {STATUS_LABEL[column]}
              <span className="count">{tasks.length}</span>
              {column === "done" && <Icon icon={Tick02Icon} />}
            </h2>
            <ul>
              {tasks.map((task) => {
                const info = details[task.id] ?? {};
                const state = status.get(task.id)!;
                return (
                  <li
                    key={task.id}
                    className="card"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", task.id);
                      setDragging(task.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    onClick={(e) => !(e.target as HTMLElement).closest("[data-action]") && onOpen(task.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setMenu({ x: e.clientX || rect.left, y: e.clientY || rect.top, task });
                    }}
                  >
                    <div className="card-top">
                      <button type="button" className="task-label">{task.label}</button>
                      <button
                        type="button"
                        className="button-subtle button-icon card-more"
                        data-action
                        aria-label={`Actions for ${task.label}`}
                        aria-haspopup="menu"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setMenu({ x: rect.left, y: rect.bottom + 4, task });
                        }}
                      >
                        <Icon icon={MoreHorizontalIcon} />
                      </button>
                    </div>
                    {(info.due || info.labels || state === "blocked") && (
                      <div className="card-tags">
                        {state === "blocked" && <Lozenge status="blocked" />}
                        {info.due && (
                          <span className="tag">
                            <Icon icon={Calendar03Icon} size={14} />
                            <span className="sr-only">Due </span>
                            {formatDay(info.due)}
                          </span>
                        )}
                        {info.labels?.split(",").map((l) => l.trim()).filter(Boolean).map((l, i) => (
                          <span key={i} className="tag">{l}</span>
                        ))}
                      </div>
                    )}
                    <div className="card-foot">
                      <TypeIcon type={info.type} />
                      <code className={`key${column === "done" ? " key-done" : ""}`}>{task.id}</code>
                      <span className="card-end">
                        {info.points && (
                          <span className="count">
                            <span className="sr-only">Story points </span>
                            {info.points}
                          </span>
                        )}
                        {info.priority && <PriorityIcon priority={info.priority} />}
                        {info.assignee?.trim() && <Avatar name={info.assignee.trim()} />}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
            {adding === column ? (
              <form
                className="card-new"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = new FormData(e.currentTarget).get("name")!.toString().trim();
                  if (!name) return;
                  onAdd(name, { stage: column, details: lane.details, group: lane.group });
                  e.currentTarget.reset();
                }}
                onKeyDown={(e) => e.key === "Escape" && setAdding(null)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAdding(null)}
              >
                <input name="name" aria-label={`New task in ${STATUS_LABEL[column]}`} placeholder="What needs to be done?" autoFocus autoComplete="off" />
                <button type="submit" className="button-primary">Create</button>
              </form>
            ) : (
              <button type="button" className="button-subtle column-add" onClick={() => setAdding(column)}>
                <Icon icon={Add01Icon} /> Create
                <span className="sr-only"> in {STATUS_LABEL[column]}</span>
              </button>
            )}
          </section>
        );
      })}
      {menu && (
        <Menu
          x={menu.x}
          y={menu.y}
          label={`Actions for ${menu.task.label}`}
          onClose={() => setMenu(null)}
          items={[
            { label: "Open task", run: () => onOpen(menu.task.id) },
            ...COLUMNS.filter((c) => c !== columnOf(menu.task.id)).map((c) => ({
              label: `Move to ${STATUS_LABEL[c]}`,
              run: () => onStage(menu.task.id, c),
            })),
            { label: "Delete task", run: () => onDelete(menu.task.id), danger: true },
          ]}
        />
      )}
    </div>
  );
}
