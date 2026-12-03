"use client";

import Image from "next/image";
import {
  Add01Icon,
  InformationCircleIcon,
  LayoutTwoRowIcon,
  Moon02Icon,
  Search01Icon,
  SidebarLeftIcon,
  Sun03Icon,
  UndoIcon,
} from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initials, matches, newId, NO_FILTERS, PRIORITY_LABEL, TYPE_LABEL, type Details } from "@/lib/details";
import { addLink, addTask, linkProblem, nextId, removeLink, removeTask, renameTask } from "@/lib/edit";
import type { Point } from "@/lib/geometry";
import { parseMermaid, writeMarks } from "@/lib/mermaid";
import type { Project } from "@/lib/project";
import { createSaver } from "@/lib/saver";
import { SAMPLE } from "@/lib/sample";
import { resolveStatus, STATUS_LABEL, type Stage } from "@/lib/status";
import { AboutDialog, CoffeeLink } from "./About";
import { Graph, type Positions } from "./Graph";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";
import { KanbanView, type Group, type NewTask } from "./KanbanView";
import { ListView } from "./ListView";
import type { Loaded } from "./Loader";
import { TaskDialog } from "./TaskDialog";
import { TextPanel, useNarrow } from "./TextPanel";
import { Toaster, useToasts } from "./Toasts";

const THEME_KEY = "graph-tree:theme";
const VIEWS = { graph: "Graph", board: "Board", list: "List" } as const;

type ViewName = keyof typeof VIEWS;
type Theme = "dark" | "light";

function loadTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

async function send(data: Project, revision: number) {
  const response = await fetch("/api/project", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data, revision }),
  });
  if (response.status === 409) return "conflict" as const;
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
  return (await response.json()) as { revision: number };
}

const logged = (details: Details, text: string): Details => ({
  ...details,
  history: [{ id: newId(), text, at: new Date().toISOString() }, ...(details.history ?? [])].slice(0, 50),
});

export default function Workspace({ initial, version }: { initial: Loaded; version: string }) {
  const [project, setProject] = useState<Project>(initial.project);
  const { text, positions, details } = project;
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [view, setView] = useState<ViewName>("graph");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("none");
  const [about, setAbout] = useState(false);
  // The side panel starts open; the narrow-screen drawer starts closed, so the graph shows first.
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const narrow = useNarrow();
  const textOpen = narrow ? drawerOpen : panelOpen;
  const [creating, setCreating] = useState(false);
  const [frameRequest, setFrameRequest] = useState(0);
  /** Positions from before the last tidy, until a task is moved again. */
  const [beforeTidy, setBeforeTidy] = useState<Positions | null>(null);
  const { toasts, notify, dismiss } = useToasts();
  const pasted = useRef(false);
  /** Always the newest project, so actions and Undo never work from a stale copy. */
  const latest = useRef(project);
  const saver = useRef<ReturnType<typeof createSaver<Project>>>(null);

  const graph = useMemo(() => parseMermaid(text), [text]);
  const { status, looped } = useMemo(() => resolveStatus(graph), [graph]);

  const commit = useCallback((next: Project) => {
    latest.current = next;
    setProject(next);
  }, []);
  const patch = useCallback(
    (change: (current: Project) => Partial<Project>) => commit({ ...latest.current, ...change(latest.current) }),
    [commit],
  );
  const setText = (next: string) => patch(() => ({ text: next }));

  useEffect(() => {
    const root = document.documentElement;
    // Swap every color at once instead of letting transitions smear the change.
    root.classList.add("no-transitions");
    root.dataset.theme = theme;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("no-transitions")));
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
    return () => cancelAnimationFrame(frame);
  }, [theme]);

  useEffect(() => {
    const created = createSaver<Project>({
      revision: initial.revision,
      send,
      onError: () =>
        notify({
          kind: "error",
          title: "Unable to save",
          detail: "Check that the server is running.",
          action: { label: "Try again", run: () => void created.flush() },
        }),
      onConflict: () =>
        notify({
          kind: "error",
          title: "Changed in another window",
          detail: "Copy anything you need, then reload. New changes here aren’t saved.",
          action: { label: "Reload", run: () => location.reload() },
        }),
    });
    saver.current = created;
    const warn = (event: BeforeUnloadEvent) => {
      if (!created.unsaved()) return;
      void created.flush();
      event.preventDefault();
    };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [initial, notify]);

  useEffect(() => {
    // Opening the app must not count as a change, or other windows would conflict.
    if (project === initial.project && !initial.needsSave) return;
    saver.current!.push(project);
  }, [project, initial]);

  // Report the result of a paste once the new text has been read.
  useEffect(() => {
    if (!pasted.current) return;
    pasted.current = false;
    const timer = setTimeout(() => {
      const bad = graph.errors.length;
      notify(
        bad
          ? { kind: "error", title: `Unable to read ${bad === 1 ? "one line" : `${bad} lines`}`, detail: `Check line ${graph.errors[0].line}.` }
          : { kind: "success", title: "Flowchart imported" },
      );
    });
    return () => clearTimeout(timer);
  }, [graph, notify]);

  /** A change that can be taken back from its toast, as long as nothing else changed the text. */
  const undoable = (title: string, change: (current: Project) => Partial<Project>) => {
    const before = latest.current;
    patch(change);
    const after = latest.current.text;
    notify({
      kind: "success",
      title,
      action: {
        label: "Undo",
        run: () => {
          if (latest.current.text !== after)
            return notify({ kind: "error", title: "Unable to undo", detail: "The flowchart has changed since then." });
          commit(before);
        },
      },
    });
  };

  const stage = (id: string, to: Stage) => {
    const parsed = parseMermaid(latest.current.text);
    const before = resolveStatus(parsed);
    const name = (task: string) => parsed.tasks.find((t) => t.id === task)!.label;
    const from = before.status.get(id)!;
    if (from === to) return;
    if (from === "blocked") {
      // A blocked task already sits in To do.
      if (to === "todo") return;
      const waiting = before.blockers.get(id)!.map(name).join(", ");
      return notify({ kind: "error", title: `${name(id)} is blocked`, detail: waiting && `Complete ${waiting} first.` });
    }
    // Marks on blocked tasks are stale, so only the chosen task changes.
    parsed.done.delete(id);
    parsed.active.delete(id);
    if (to === "done") parsed.done.add(id);
    if (to === "progress") parsed.active.add(id);
    const next = writeMarks(latest.current.text, parsed.done, parsed.active);
    patch((p) => ({
      text: next,
      details: { ...p.details, [id]: logged(p.details[id] ?? {}, `Status changed from ${STATUS_LABEL[from]} to ${STATUS_LABEL[to]}`) },
    }));
    const unblocked = [...resolveStatus(parseMermaid(next)).status]
      .filter(([task, value]) => value !== "blocked" && before.status.get(task) === "blocked")
      .map(([task]) => name(task));
    notify({
      kind: "success",
      title: `${name(id)}: ${STATUS_LABEL[to]}`,
      detail: unblocked.length ? `Unblocked ${unblocked.join(", ")}.` : undefined,
    });
  };

  const create = (label: string, at?: Point, blockedBy?: string, extra?: NewTask) => {
    const id = nextId([...parseMermaid(latest.current.text).tasks.map((t) => t.id), ...Object.keys(latest.current.details)]);
    patch((p) => {
      const added = addTask(p.text, id, label);
      let next = blockedBy ? addLink(added, blockedBy, id) : added;
      if (extra && extra.stage !== "todo") {
        const { done, active } = parseMermaid(next);
        (extra.stage === "done" ? done : active).add(id);
        next = writeMarks(next, done, active);
      }
      return {
        text: next,
        positions: at ? { ...p.positions, [id]: at } : p.positions,
        details: { ...p.details, [id]: logged(extra?.details ?? {}, "Task created") },
      };
    });
    notify({ kind: "success", title: `Created ${label}` });
  };

  const link = (source: string, target: string) => {
    const problem = linkProblem(latest.current.text, source, target);
    if (problem) return notify({ kind: "error", title: "Unable to link", detail: problem });
    const label = (id: string) => graph.tasks.find((t) => t.id === id)?.label ?? id;
    undoable(`${label(source)} now blocks ${label(target)}`, (p) => ({
      text: addLink(p.text, source, target),
      details: { ...p.details, [target]: logged(p.details[target] ?? {}, `Linked: blocked by ${label(source)}`) },
    }));
  };

  const unlink = (source: string, target: string) =>
    undoable("Link removed", (p) => ({ text: removeLink(p.text, source, target) }));

  const remove = (id: string) => {
    const label = graph.tasks.find((t) => t.id === id)!.label;
    setOpenId(null);
    undoable(`Deleted ${label}`, (p) => {
      const nextDetails = { ...p.details };
      const nextPositions = { ...p.positions };
      delete nextDetails[id];
      delete nextPositions[id];
      return { text: removeTask(p.text, id), details: nextDetails, positions: nextPositions };
    });
  };

  const rename = (id: string, name: string) => {
    // An edit can still be pending for a task that was just deleted.
    if (!parseMermaid(latest.current.text).tasks.some((t) => t.id === id)) return;
    patch((p) => ({
      text: renameTask(p.text, id, name),
      details: { ...p.details, [id]: logged(p.details[id] ?? {}, `Renamed to ${name.trim()}`) },
    }));
    notify({ kind: "success", title: "Title saved" });
  };

  const update = useCallback(
    (id: string, change: (current: Details) => Details) =>
      patch((p) => ({ details: { ...p.details, [id]: change(p.details[id] ?? {}) } })),
    [patch],
  );

  const move = useCallback(
    (id: string, to: Point) => {
      setBeforeTidy(null);
      patch((p) => ({ positions: { ...p.positions, [id]: to } }));
    },
    [patch],
  );

  const tidy = () => {
    patch(() => ({ positions: beforeTidy ?? {} }));
    setBeforeTidy(beforeTidy ? null : positions);
    setFrameRequest((n) => n + 1);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(latest.current.text);
      notify({ kind: "success", title: "Flowchart copied" });
    } catch {
      notify({ kind: "error", title: "Unable to copy", detail: "Select the text and copy it yourself." });
    }
  };

  const visible = new Set(graph.tasks.filter((t) => matches(filters, t.id, t.label, details[t.id])).map((t) => t.id));
  const assignees = [...new Set(graph.tasks.map((t) => details[t.id]?.assignee?.trim()).filter(Boolean))] as string[];
  const filtering = Object.values(filters).some(Boolean);
  const labels = new Map(graph.tasks.map((t) => [t.id, t.label]));
  const shared = { graph, status, details, visible, onStage: stage, onOpen: setOpenId };

  const select = (key: "type" | "priority", label: string, options: [string, string][]) => (
    <select aria-label={`Filter by ${label.toLowerCase()}`} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map(([value, name]) => (
        <option key={value} value={value}>{name}</option>
      ))}
    </select>
  );

  return (
    <div className="app">
      <a className="skip" href="#content">Skip to content</a>
      <header className="bar">
        <div className="brand">
          <h1>
            <Image className="logo logo-dark" src="/logo-white.png" alt="Graph Tree" width={128} height={22} loading="eager" />
            <Image className="logo logo-light" src="/logo.png" alt="Graph Tree" width={128} height={22} loading="eager" />
          </h1>
          <span className="version">
            <span className="sr-only">Version </span>
            <span aria-hidden="true">v</span>
            {version}
          </span>
        </div>
        <nav className="tabs" aria-label="Views">
          {Object.entries(VIEWS).map(([value, name]) => (
            <button key={value} type="button" aria-current={view === value ? "page" : undefined} onClick={() => setView(value as ViewName)}>
              {name}
            </button>
          ))}
        </nav>
        <div className="actions">
          <CoffeeLink />
          <button type="button" className="button-subtle button-icon" aria-label="About and credits" title="About and credits" onClick={() => setAbout(true)}>
            <Icon icon={InformationCircleIcon} />
          </button>
          <button
            type="button"
            className="button-subtle button-icon"
            aria-label={theme === "dark" ? "Use light mode" : "Use dark mode"}
            title={theme === "dark" ? "Use light mode" : "Use dark mode"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Icon icon={theme === "dark" ? Sun03Icon : Moon02Icon} />
          </button>
          <button type="button" className="button-primary" onClick={() => setCreating(true)}>
            <Icon icon={Add01Icon} /> Create
          </button>
        </div>
      </header>

      <div className="toolbar" role="search">
        <div className="search">
          <Icon icon={Search01Icon} />
          <input type="search" aria-label="Search tasks" placeholder="Search" value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
        </div>
        {select("type", "Type", Object.entries(TYPE_LABEL))}
        {select("priority", "Priority", Object.entries(PRIORITY_LABEL))}
        {assignees.length > 0 && (
          <div className="people" role="group" aria-label="Filter by assignee">
            {assignees.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                aria-pressed={filters.assignee === name}
                onClick={() => setFilters({ ...filters, assignee: filters.assignee === name ? "" : name })}
              >
                {initials(name)}
              </button>
            ))}
          </div>
        )}
        {filtering && (
          <button type="button" className="button-subtle" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
        )}
        <span className="sr-only" role="status">{filtering ? `${visible.size} matching tasks` : ""}</span>
        {view === "board" && (
          <div className="actions">
            <select aria-label="Group by" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
              <option value="none">Group: None</option>
              <option value="assignee">Group: Assignee</option>
              <option value="type">Group: Type</option>
            </select>
          </div>
        )}
        {view === "graph" && (
          <div className="actions">
            <button type="button" className="button-subtle" onClick={tidy} disabled={!Object.keys(positions).length && !beforeTidy}>
              <Icon icon={beforeTidy ? UndoIcon : LayoutTwoRowIcon} /> {beforeTidy ? "Undo tidy" : "Tidy layout"}
            </button>
          </div>
        )}
      </div>

      <main className="body" id="content" tabIndex={-1}>
        {view === "graph" && (
          <>
            <TextPanel
              narrow={narrow}
              open={textOpen}
              onClose={() => setDrawerOpen(false)}
              heading={
                <>
                  <label id="source-label" htmlFor="source">Mermaid flowchart</label>
                  <InfoTip label="About the flowchart syntax">
                    <p><code>a[Design] --&gt; b[Build]</code> means Design blocks Build.</p>
                    <p><code>class a done</code> and <code>class b active</code> set status.</p>
                  </InfoTip>
                  <button type="button" className="button-subtle heading-end" onClick={copy}>Copy</button>
                </>
              }
            >
              <textarea
                id="source"
                name="source"
                value={text}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                aria-describedby="source-messages"
                aria-invalid={graph.errors.length > 0}
                placeholder={"flowchart LR\n    a[Design] --> b[Build]"}
                onChange={(e) => setText(e.target.value)}
                onPaste={() => {
                  pasted.current = true;
                  setFrameRequest((n) => n + 1);
                }}
              />
              <div id="source-messages" className="messages" role="status">
                {graph.errors.map((e, i) => (
                  <p key={i}>Line {e.line}: {e.message}</p>
                ))}
                {looped.length > 0 && <p>Remove one arrow from the loop to unblock {looped.map((id) => labels.get(id)).join(", ")}.</p>}
              </div>
              {/* A modal drawer covers the page, so messages have to appear inside it. */}
              {narrow && drawerOpen && <Toaster toasts={toasts} onDismiss={dismiss} />}
            </TextPanel>

            <div className="canvas">
              {/* Sits against the panel's edge, in the same place whether the panel is open or closed. */}
              <button
                type="button"
                className="button-icon panel-toggle"
                aria-label="Text panel"
                title={textOpen ? "Hide text panel" : "Show text panel"}
                aria-expanded={textOpen}
                aria-haspopup={narrow ? "dialog" : undefined}
                aria-controls="editor"
                onClick={() => (narrow ? setDrawerOpen(true) : setPanelOpen(!panelOpen))}
              >
                <Icon icon={SidebarLeftIcon} />
              </button>
              <Graph
                {...shared}
                positions={positions}
                onMove={move}
                onCreate={create}
                onLink={link}
                onUnlink={unlink}
                onDelete={remove}
                frameRequest={frameRequest}
              />
              {graph.tasks.length === 0 && (
                <div className="empty">
                  <h2>No tasks yet</h2>
                  <p>Create a task, or add a Mermaid flowchart in the text panel.</p>
                  {/* Only offered when there is no text it could overwrite. */}
                  {!text.trim() && (
                    <button type="button" onClick={() => { patch(() => ({ text: SAMPLE, positions: {} })); setFrameRequest((n) => n + 1); }}>
                      Load example
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        {view === "board" && (
          <KanbanView {...shared} group={group} onDelete={remove} onAdd={(label, extra) => create(label, undefined, undefined, extra)} />
        )}
        {view === "list" && <ListView {...shared} />}
      </main>

      {about && <AboutDialog version={version} onClose={() => setAbout(false)} />}
      {creating && <CreateDialog onCreate={create} onClose={() => setCreating(false)} />}
      {openId && status.has(openId) ? (
        <TaskDialog
          id={openId}
          graph={graph}
          status={status}
          details={details[openId] ?? {}}
          onUpdate={update}
          onStage={stage}
          onRename={rename}
          onLink={link}
          onUnlink={unlink}
          onDelete={remove}
          onOpen={setOpenId}
          onClose={() => setOpenId(null)}
          notify={notify}
          toasts={toasts}
          onDismiss={dismiss}
        />
      ) : (
        !(narrow && drawerOpen && view === "graph") && <Toaster toasts={toasts} onDismiss={dismiss} />
      )}
    </div>
  );
}

function CreateDialog({ onCreate, onClose }: { onCreate: (label: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="create-title" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name")!.toString().trim();
          if (!name) return;
          dialog.current!.close();
          onCreate(name);
        }}
      >
        <h2 id="create-title">Create task</h2>
        <label>
          Summary
          <input name="name" autoFocus autoComplete="off" required />
        </label>
        <div className="inline-actions">
          <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Cancel</button>
          <button type="submit" className="button-primary">Create task</button>
        </div>
      </form>
    </dialog>
  );
}
