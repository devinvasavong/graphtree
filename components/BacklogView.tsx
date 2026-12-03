"use client";

import { Add01Icon, ArrowRight01Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import { formatDay, type Details } from "@/lib/details";
import type { ParsedGraph, Task } from "@/lib/mermaid";
import type { Sprint } from "@/lib/sprints";
import { STATUS_LABEL, type Stage, type Status } from "@/lib/status";
import { Avatar, PriorityIcon, TypeIcon } from "./Badges";
import { Icon } from "./Icon";
import { Lozenge } from "./Lozenge";
import { Menu, type MenuItem } from "./Menu";

type Props = {
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Record<string, Details>;
  visible: Set<string>;
  sprints: Sprint[];
  onOpen: (id: string) => void;
  onStage: (id: string, stage: Stage) => void;
  onAssign: (task: string, sprint: string) => void;
  onAdd: (label: string, sprint: string) => void;
  onAddSprint: () => void;
  onEditSprint: (id: string, change: Partial<Sprint>) => void;
  onStartSprint: (id: string) => void;
  onCompleteSprint: (id: string) => void;
  onRemoveSprint: (id: string) => void;
};

type OpenMenu = { x: number; y: number; label: string; items: MenuItem[] };

const ORDER = { active: 0, planned: 1, done: 2 };
const TALLIES = [
  ["todo", "to do"],
  ["progress", "in progress"],
  ["done", "done"],
] as const;

export function BacklogView(props: Props) {
  const { graph, status, details, sprints } = props;
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set(sprints.filter((s) => s.state === "done").map((s) => s.id)));
  const [adding, setAdding] = useState<string | null>(null);
  const [editing, setEditing] = useState<Sprint | null>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);

  const open = sprints.filter((s) => s.state !== "done").sort((a, b) => ORDER[a.state] - ORDER[b.state]);
  const finished = sprints.filter((s) => s.state === "done").reverse();
  const known = new Set(sprints.map((s) => s.id));
  const inSprint = (id: string) => graph.tasks.filter((t) => details[t.id]?.sprint === id);
  // Finished work that was never planned doesn't belong on a to-do list.
  const backlog = graph.tasks.filter((t) => !known.has(details[t.id]?.sprint ?? "") && status.get(t.id) !== "done");
  const running = sprints.some((s) => s.state === "active");
  const groups = new Map(graph.groups.map((g) => [g.id, g.label]));
  const points = (tasks: Task[]) => tasks.reduce((sum, t) => sum + (Number(details[t.id]?.points) || 0), 0);

  const showMenu = (button: HTMLElement, label: string, items: MenuItem[]) => {
    const box = button.getBoundingClientRect();
    setMenu({ x: box.left, y: box.bottom + 4, label, items });
  };

  const taskMenu = (task: Task, current: string): MenuItem[] => {
    const state = status.get(task.id)!;
    return [
      { label: "Open task", run: () => props.onOpen(task.id) },
      ...open.filter((s) => s.id !== current).map((s) => ({ label: `Move to ${s.name}`, run: () => props.onAssign(task.id, s.id) })),
      ...(current ? [{ label: "Move to backlog", run: () => props.onAssign(task.id, "") }] : []),
      ...(state === "blocked"
        ? []
        : TALLIES.filter(([stage]) => stage !== state).map(([stage]) => ({
            label: `Mark ${STATUS_LABEL[stage].toLowerCase()}`,
            run: () => props.onStage(task.id, stage),
          }))),
    ];
  };

  const row = (task: Task, current: string) => {
    const info = details[task.id] ?? {};
    const state = status.get(task.id)!;
    return (
      <li
        key={task.id}
        className="work-row"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", task.id);
          setDragging(task.id);
        }}
        onDragEnd={() => {
          setDragging(null);
          setOver(null);
        }}
        // The whole row opens the task; its summary button is the keyboard path.
        onClick={(e) => !(e.target as HTMLElement).closest("button") && props.onOpen(task.id)}
      >
        <TypeIcon type={info.type} />
        <code className={`key work-key${state === "done" ? " key-done" : ""}`}>{task.id}</code>
        <button type="button" className="work-summary" onClick={() => props.onOpen(task.id)}>{task.label}</button>
        <span className="work-meta">
          {task.group && <span className="tag">{groups.get(task.group)}</span>}
          <Lozenge status={state} />
          <span className="work-points">
            {info.points && (
              <span className="count">
                <span className="sr-only">Story points </span>
                {info.points}
              </span>
            )}
          </span>
          <span className="work-icon">{info.priority && <PriorityIcon priority={info.priority} />}</span>
          <span className="work-avatar">{info.assignee?.trim() && <Avatar name={info.assignee.trim()} />}</span>
          <button
            type="button"
            className="button-subtle button-icon"
            aria-label={`Actions for ${task.label}`}
            aria-haspopup="menu"
            onClick={(e) => showMenu(e.currentTarget, `Actions for ${task.label}`, taskMenu(task, current))}
          >
            <Icon icon={MoreHorizontalIcon} />
          </button>
        </span>
      </li>
    );
  };

  const section = (sprint: Sprint | null) => {
    const id = sprint?.id ?? "";
    const name = sprint?.name ?? "Backlog";
    const tasks = sprint ? inSprint(sprint.id) : backlog;
    const shown = tasks.filter((t) => props.visible.has(t.id));
    const expanded = !closed.has(id);
    const done = sprint?.state === "done";
    const total = points(tasks);
    const dates = [sprint?.start, sprint?.end].map((day) => (day ? formatDay(day) : ""));

    return (
      <section
        key={id}
        aria-label={name}
        className={`plan${over === id ? " plan-over" : ""}`}
        onDragOver={(e) => {
          if (!dragging || done) return;
          e.preventDefault();
          setOver(id);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          if (dragging) props.onAssign(dragging, id);
          setDragging(null);
          setOver(null);
        }}
      >
        <header className="plan-head">
          <button
            type="button"
            className="button-subtle plan-toggle"
            aria-expanded={expanded}
            onClick={() => setClosed((all) => new Set(expanded ? [...all, id] : [...all].filter((x) => x !== id)))}
          >
            <Icon icon={ArrowRight01Icon} size={16} />
            <span className="plan-name">{name}</span>
          </button>
          <span className="subtle">
            {sprint && !done && !sprint.start && !sprint.end ? (
              <button type="button" className="button-link" onClick={() => setEditing(sprint)}>Add dates</button>
            ) : (
              dates.some(Boolean) && `${dates[0] || "No start"} – ${dates[1] || "no end"}`
            )}{" "}
            ({tasks.length} {tasks.length === 1 ? "work item" : "work items"}
            {total > 0 && `, ${total} points`})
          </span>
          {sprint?.state === "active" && <span className="lozenge lozenge-progress">Active</span>}
          <div className="actions">
            <span className="tallies">
              {TALLIES.map(([stage, label]) => {
                // Blocked work is still to do.
                const count = tasks.filter((t) => {
                  const s = status.get(t.id)!;
                  return (s === "blocked" ? "todo" : s) === stage;
                }).length;
                return (
                  <span key={stage} className={`count lozenge-${stage}`} title={`${count} ${label}`}>
                    {count}
                    <span className="sr-only"> {label}</span>
                  </span>
                );
              })}
            </span>
            {!sprint && (
              <button type="button" onClick={props.onAddSprint}>Create sprint</button>
            )}
            {sprint?.state === "active" && <button type="button" onClick={() => props.onCompleteSprint(id)}>Complete sprint</button>}
            {sprint?.state === "planned" && (
              <button
                type="button"
                disabled={running || !tasks.length}
                title={running ? "Complete the active sprint first" : !tasks.length ? "Add a work item first" : undefined}
                onClick={() => props.onStartSprint(id)}
              >
                Start sprint
              </button>
            )}
            {sprint && !done && (
              <button
                type="button"
                className="button-subtle button-icon"
                aria-label={`Actions for ${name}`}
                aria-haspopup="menu"
                onClick={(e) =>
                  showMenu(e.currentTarget, `Actions for ${name}`, [
                    { label: "Edit sprint", run: () => setEditing(sprint) },
                    ...(sprint.state === "planned" ? [{ label: "Delete sprint", run: () => props.onRemoveSprint(id), danger: true }] : []),
                  ])
                }
              >
                <Icon icon={MoreHorizontalIcon} />
              </button>
            )}
          </div>
          {sprint?.goal && <p className="plan-goal">{sprint.goal}</p>}
        </header>
        {expanded && (
          <>
            {shown.length > 0 ? (
              <ul className="work-list">{shown.map((t) => row(t, id))}</ul>
            ) : (
              <p className="plan-empty">
                {tasks.length
                  ? "No work items match the filters."
                  : done
                    ? "No work items were finished."
                    : sprint
                      ? "Drag work items here, or use their actions menu."
                      : "Your backlog is empty."}
              </p>
            )}
            {!done &&
              (adding === id ? (
                <form
                  className="plan-new"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const label = new FormData(e.currentTarget).get("name")!.toString().trim();
                    if (!label) return;
                    props.onAdd(label, id);
                    e.currentTarget.reset();
                  }}
                  onKeyDown={(e) => e.key === "Escape" && setAdding(null)}
                  onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAdding(null)}
                >
                  <input name="name" aria-label={`New work item in ${name}`} placeholder="What needs to be done?" autoFocus autoComplete="off" />
                  <button type="submit" className="button-primary">Create</button>
                </form>
              ) : (
                <button type="button" className="button-subtle plan-add" onClick={() => setAdding(id)}>
                  <Icon icon={Add01Icon} /> Create<span className="sr-only"> in {name}</span>
                </button>
              ))}
          </>
        )}
      </section>
    );
  };

  return (
    <div className="backlog">
      {/* Side by side on wide screens, so any number of sprints never pushes the backlog away. */}
      {sprints.length > 0 && (
        <div className="plan-column" role="region" aria-label="Sprints" tabIndex={0}>
          {open.map(section)}
          {finished.length > 0 && <h2 className="plan-heading">Completed sprints</h2>}
          {finished.map(section)}
        </div>
      )}
      <div className="plan-column" role="region" aria-label="Backlog list" tabIndex={0}>
        {section(null)}
      </div>
      {menu && <Menu {...menu} onClose={() => setMenu(null)} />}
      {editing && (
        <SprintDialog sprint={editing} onSave={(change) => props.onEditSprint(editing.id, change)} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function SprintDialog({ sprint, onSave, onClose }: { sprint: Sprint; onSave: (change: Partial<Sprint>) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [start, setStart] = useState(sprint.start ?? "");
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="sprint-title" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const read = (key: string) => data.get(key)!.toString().trim();
          if (!read("name")) return;
          onSave({ name: read("name"), start: read("start"), end: read("end"), goal: read("goal") });
          dialog.current!.close();
        }}
      >
        <div className="modal-body">
          <h2 id="sprint-title">Edit sprint</h2>
          <label>
            Sprint name
            <input name="name" defaultValue={sprint.name} maxLength={80} required autoFocus autoComplete="off" />
          </label>
          <div className="field-pair">
            <label>
              Start date
              <input type="date" name="start" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label>
              End date
              <input type="date" name="end" defaultValue={sprint.end} min={start || undefined} />
            </label>
          </div>
          <label>
            Sprint goal
            <textarea name="goal" rows={3} defaultValue={sprint.goal} maxLength={500} />
          </label>
        </div>
        <div className="modal-footer">
          <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Cancel</button>
          <button type="submit" className="button-primary">Save sprint</button>
        </div>
      </form>
    </dialog>
  );
}
