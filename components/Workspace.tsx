"use client";

import Image from "next/image";
import {
  Add01Icon,
  FilterIcon,
  InformationCircleIcon,
  LayoutTwoRowIcon,
  MoreHorizontalIcon,
  Moon02Icon,
  Search01Icon,
  Share08Icon,
  SidebarLeftIcon,
  Sun03Icon,
  UndoIcon,
} from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initials, matches, newId, NO_FILTERS, PRIORITY_LABEL, TYPE_LABEL, type Details } from "@/lib/details";
import { addLink, addTask, linkProblem, nextId, removeLink, removeTask, renameTask, setGroup as groupTask } from "@/lib/edit";
import { WEB } from "@/lib/mode";
import { projectApi } from "@/lib/project-api";
import type { Point } from "@/lib/geometry";
import { parseMermaid, writeMarks } from "@/lib/mermaid";
import type { Project } from "@/lib/project";
import { createSaver } from "@/lib/saver";
import { SAMPLE, SAMPLE_DETAILS } from "@/lib/sample";
import { resolveStatus, STATUS_LABEL, type Stage } from "@/lib/status";
import { addSprint, assignSprint, completeSprint, removeSprint, startSprint, updateSprint } from "@/lib/sprints";
import { exportFile, fileName, importFile, MAX_FILE_BYTES } from "@/lib/transfer";
import { AboutDialog, CoffeeLink } from "./About";
import { BacklogView } from "./BacklogView";
import { FlowchartProblems } from "./FlowchartProblems";
import { Graph, type Positions } from "./Graph";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";
import { KanbanView, type Group, type NewTask } from "./KanbanView";
import { ListView } from "./ListView";
import { closePopover, Popover } from "./Popover";
import { PaidDialog, ReplaceDialog } from "./PaidDialog";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { ShareDialog } from "./ShareDialog";
import type { Loaded } from "./Loader";
import { TaskDialog } from "./TaskDialog";
import { TextPanel, useNarrow } from "./TextPanel";
import { TimelineView, type Zoom } from "./TimelineView";
import { Toaster, useToasts } from "./Toasts";

const THEME_KEY = "graph-tree:theme";
const VIEWS = { graph: "Graph", board: "Board", list: "List", backlog: "Backlog", timeline: "Timeline" } as const;

type ViewName = keyof typeof VIEWS;
type Theme = "dark" | "light";

function loadTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

async function send(data: Project, revision: number, target: { id: string; name: string }) {
  const response = await projectApi("/api/project", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...target, data, revision }),
  });
  if (response.status === 409) return "conflict" as const;
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
  return (await response.json()) as { revision: number };
}

const logged = (details: Details, text: string): Details => ({
  ...details,
  history: [{ id: newId(), text, at: new Date().toISOString() }, ...(details.history ?? [])].slice(0, 50),
});

type Props = { initial: Loaded; version: string; onOpenProject: (id: string) => void };

export default function Workspace({ initial, version, onOpenProject }: Props) {
  const [projects, setProjects] = useState(initial.projects);
  const [project, setProject] = useState<Project>(initial.project);
  const { text, positions, details, sprints = [] } = project;
  /** Board shows only the active sprint's tasks. */
  const [sprintOnly, setSprintOnly] = useState(false);
  const [zoom, setZoom] = useState<Zoom>("weeks");
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [view, setView] = useState<ViewName>("graph");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("none");
  const [about, setAbout] = useState(false);
  const [sharing, setSharing] = useState(false);
  /** Website only: the paid plan notice, and an import waiting to replace the project. */
  const [paid, setPaid] = useState(false);
  const [incoming, setIncoming] = useState<{ name: string; project: Project } | null>(null);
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
  const source = useRef<HTMLTextAreaElement>(null);
  /** Always the newest project, so actions and Undo never work from a stale copy. */
  const latest = useRef(project);
  const saver = useRef<ReturnType<typeof createSaver<Project>>>(null);
  const revision = useRef(initial.revision);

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
      revision: revision.current,
      send: async (data, at) => {
        const result = await send(data, at, { id: initial.id, name: initial.name });
        if (result !== "conflict") revision.current = result.revision;
        return result;
      },
      onError: () =>
        notify({
          kind: "error",
          title: "Unable to save",
          detail: WEB ? "This browser’s storage may be full or blocked. Export your project to keep a copy." : "Check that the server is running.",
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
    return () => {
      removeEventListener("beforeunload", warn);
      // Otherwise a replaced saver still sends, and the two saves conflict.
      created.cancel();
    };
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
        graph.unsupported
          ? { kind: "error", title: "Unable to import", detail: `That’s a ${graph.unsupported}. Paste a flowchart instead.` }
          : bad
          ? { kind: "error", title: `Unable to read ${bad === 1 ? "one line" : `${bad} lines`}`, detail: `Check line ${graph.errors[0].line} in the text panel.` }
          : { kind: "quiet", title: "Flowchart imported" },
      );
    });
    return () => clearTimeout(timer);
  }, [graph, notify]);

  /** A change that can be taken back from its toast, as long as nothing else changed the text. */
  const undoable = (title: string, change: (current: Project) => Partial<Project>, group?: string) => {
    const before = latest.current;
    patch(change);
    const after = latest.current.text;
    notify({
      kind: "success",
      title,
      group,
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
      kind: "quiet",
      title: `${name(id)}: ${STATUS_LABEL[to]}`,
      detail: unblocked.length ? `Unblocked ${unblocked.join(", ")}.` : undefined,
    });
  };

  const create = (label: string, at?: Point, blockedBy?: string, extra?: NewTask) => {
    // Adding flowchart lines to another kind of diagram would only muddle it.
    const { unsupported } = parseMermaid(latest.current.text);
    if (unsupported)
      return notify({ kind: "error", title: "Unable to create a task", detail: `Replace the ${unsupported} with a flowchart first.` });
    const id = nextId([...parseMermaid(latest.current.text).tasks.map((t) => t.id), ...Object.keys(latest.current.details)]);
    patch((p) => {
      const added = addTask(p.text, id, label);
      let next = blockedBy ? addLink(added, blockedBy, id) : added;
      if (extra?.group) next = groupTask(next, id, extra.group);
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
    // Say so on screen only when the new task isn't there to be seen.
    const { details: made } = latest.current;
    const filteredOut = !matches(filters, id, label.trim(), made[id]);
    const outsideSprint = view === "board" && sprintOnly && !!active && made[id]?.sprint !== active.id;
    notify(
      filteredOut
        ? { kind: "success", title: `Created ${label}`, detail: "Your filters are hiding it.", action: { label: "Clear filters", run: () => setFilters(NO_FILTERS) } }
        : outsideSprint
          ? { kind: "success", title: `Created ${label}`, detail: "It isn’t in the active sprint.", action: { label: "Show all tasks", run: () => setSprintOnly(false) } }
          : { kind: "quiet", title: `Created ${label}` },
    );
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

  const assignGroup = (id: string, name: string) => {
    const current = latest.current.text;
    const next = groupTask(current, id, name);
    if (next === current) return;
    undoable(name.trim() ? `Moved to ${name.trim()}` : "Removed from group", (p) => ({
      text: next,
      details: { ...p.details, [id]: logged(p.details[id] ?? {}, name.trim() ? `Group set to ${name.trim()}` : "Removed from group") },
    }), "move");
  };

  /** A change to planning data that can be taken back, as long as nothing else has changed since. */
  const sprintChange = (title: string, change: (current: Project) => Project, group?: string) => {
    const before = latest.current;
    const after = change(before);
    if (after === before) return;
    commit(after);
    notify({
      kind: "success",
      title,
      group,
      action: {
        label: "Undo",
        run: () => {
          if (latest.current !== after)
            return notify({ kind: "error", title: "Unable to undo", detail: "The project has changed since then." });
          commit(before);
        },
      },
    });
  };
  const today = () => new Date().toLocaleDateString("en-CA");
  const sprintName = (id: string) => latest.current.sprints?.find((s) => s.id === id)?.name ?? "Backlog";

  const toSprint = (task: string, sprint: string) => {
    if ((latest.current.details[task]?.sprint ?? "") === sprint) return;
    sprintChange(`Moved to ${sprintName(sprint)}`, (p) => assignSprint(p, task, sprint), "move");
  };

  const finishSprint = (id: string) => {
    const { status: now } = resolveStatus(parseMermaid(latest.current.text));
    const done = new Set([...now].filter(([, value]) => value === "done").map(([task]) => task));
    sprintChange(`Completed ${sprintName(id)}`, (p) => completeSprint(p, id, done, today()));
  };

  const setDates = (id: string, start: string, due: string, announce: boolean) => {
    const change = (p: Project): Project => ({ ...p, details: { ...p.details, [id]: { ...p.details[id], start, due } } });
    if (!announce) return commit(change(latest.current));
    sprintChange(`Rescheduled ${graph.tasks.find((t) => t.id === id)?.label ?? id}`, change, "move");
  };

  const rename = (id: string, name: string) => {
    // An edit can still be pending for a task that was just deleted.
    if (!parseMermaid(latest.current.text).tasks.some((t) => t.id === id)) return;
    patch((p) => ({
      text: renameTask(p.text, id, name),
      details: { ...p.details, [id]: logged(p.details[id] ?? {}, `Renamed to ${name.trim()}`) },
    }));
    notify({ kind: "quiet", title: "Title saved" });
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

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(latest.current.text);
      notify({ kind: "quiet", title: "Flowchart copied" });
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      notify({ kind: "error", title: "Unable to copy", detail: "Select the text and copy it yourself." });
    }
  };

  /** Writes anything pending before leaving this project. False if that failed. */
  const saved = async (title: string) => {
    await saver.current!.flush();
    if (!saver.current!.unsaved()) return true;
    notify({ kind: "error", title, detail: "Your latest changes aren’t saved." });
    return false;
  };

  /** A change to the list of projects. Returns the reply, or null after saying what went wrong. */
  const changeProjects = async (method: string, body: object, title: string) => {
    const response = await projectApi("/api/project", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (response?.ok) return response;
    notify({ kind: "error", title, detail: WEB ? "This browser’s storage may be full or blocked." : "Check your connection and try again." });
    return null;
  };

  const openProject = async (id: string) => {
    if (await saved("Unable to switch projects yet")) onOpenProject(id);
  };

  const createProject = async (name: string) => {
    if (!(await saved("Unable to create a project yet"))) return;
    const response = await changeProjects("POST", { name }, "Unable to create the project");
    if (response) onOpenProject((await response.json()).id);
  };

  const exportProject = () => {
    const name = projects.find((p) => p.id === initial.id)!.name;
    const url = URL.createObjectURL(new Blob([exportFile(name, latest.current)], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: fileName(name) });
    link.click();
    // Revoked later: some browsers start reading the file after click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  /** A new project, so an import can't overwrite anything. The website has no room for one, so it asks. */
  const importProject = async (file: File) => {
    const title = "Unable to import the project";
    const read = file.size > MAX_FILE_BYTES ? "The file is larger than 5 MB." : importFile(await file.text());
    if (typeof read === "string") return notify({ kind: "error", title, detail: read });
    if (WEB) return setIncoming(read);
    if (!(await saved("Unable to import yet"))) return;
    const response = await changeProjects("POST", { name: read.name, data: read.project }, title);
    if (response) onOpenProject((await response.json()).id);
  };

  const replaceProject = async ({ name, project: next }: { name: string; project: Project }) => {
    commit(next);
    setOpenId(null);
    setBeforeTidy(null);
    setFrameRequest((n) => n + 1);
    // The project must be saved before it can be renamed, and the saver waits briefly.
    saver.current!.push(next);
    await renameProject(name);
  };

  const renameProject = async (name: string) => {
    // A brand new project has to exist before it can be renamed.
    if (!(await saved("Unable to rename the project yet"))) return;
    if (!(await changeProjects("PATCH", { id: initial.id, name }, "Unable to rename the project"))) return;
    setProjects((all) => all.map((p) => (p.id === initial.id ? { ...p, name } : p)));
    notify({ kind: "quiet", title: "Project renamed" });
  };

  const deleteProject = async () => {
    if (!(await saved("Unable to delete the project yet"))) return;
    if (!(await changeProjects("DELETE", { id: initial.id }, "Unable to delete the project"))) return;
    onOpenProject(projects.find((p) => p.id !== initial.id)!.id);
  };

  const goToLine = (line: number) => {
    const field = source.current!;
    const lines = field.value.split("\n");
    const start = lines.slice(0, line - 1).reduce((total, l) => total + l.length + 1, 0);
    field.blur();
    field.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
    field.focus();
  };

  const useExample = () => {
    // Details already saved under the same task ids win over the example's.
    undoable("Replaced with an example", (p) => ({ text: SAMPLE, positions: {}, details: { ...SAMPLE_DETAILS, ...p.details } }));
    setFrameRequest((n) => n + 1);
  };

  const visible = new Set(graph.tasks.filter((t) => matches(filters, t.id, t.label, details[t.id])).map((t) => t.id));
  const active = sprints.find((s) => s.state === "active");
  const boardVisible =
    sprintOnly && active ? new Set([...visible].filter((id) => details[id]?.sprint === active.id)) : visible;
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

  const tabs = (
    <nav className="tabs" aria-label="Views">
      {Object.entries(VIEWS).map(([value, name]) => (
        <button key={value} type="button" aria-current={view === value ? "page" : undefined} onClick={() => setView(value as ViewName)}>
          {name}
        </button>
      ))}
    </nav>
  );
  const switcher = (
    <ProjectSwitcher
      current={initial.id}
      projects={projects}
      onOpen={openProject}
      onCreate={createProject}
      onRename={renameProject}
      onDelete={deleteProject}
      onExport={exportProject}
      onImport={importProject}
      onUpgrade={WEB ? () => setPaid(true) : undefined}
    />
  );
  const themeLabel = theme === "dark" ? "Use light mode" : "Use dark mode";
  const themeIcon = theme === "dark" ? Sun03Icon : Moon02Icon;
  const canTidy = Boolean(Object.keys(positions).length || beforeTidy);
  const tidyLabel = beforeTidy ? "Undo tidy" : "Tidy layout";
  const tidyIcon = beforeTidy ? UndoIcon : LayoutTwoRowIcon;
  const scale = (
    <select aria-label="Timeline scale" value={zoom} onChange={(e) => setZoom(e.target.value as Zoom)}>
      <option value="weeks">Weeks</option>
      <option value="months">Months</option>
    </select>
  );
  const filterCount = [filters.type, filters.priority, filters.assignee].filter(Boolean).length;
  const filterControls = (
    <>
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
    </>
  );
  const grouping = (
    <>
      {active && (
        <select aria-label="Tasks shown" value={sprintOnly ? "sprint" : "all"} onChange={(e) => setSprintOnly(e.target.value === "sprint")}>
          <option value="all">All tasks</option>
          <option value="sprint">{active.name}</option>
        </select>
      )}
    <select aria-label="Swimlanes" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
      <option value="none">Lanes: None</option>
      <option value="assignee">Lanes: Assignee</option>
      <option value="type">Lanes: Type</option>
      <option value="group">Lanes: Group</option>
    </select>
    </>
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
          {!narrow && (
            <span className="version">
              <span className="sr-only">Version </span>
              <span aria-hidden="true">v</span>
              {version}
            </span>
          )}
          {!narrow && switcher}
        </div>
        {/* On narrow screens the tabs get their own row, so they follow the actions in the DOM too. */}
        {!narrow && tabs}
        <div className="actions">
          {narrow ? (
            <Popover label="More" trigger={<Icon icon={MoreHorizontalIcon} />}>
              <button type="button" className="button-subtle" onClick={(e) => { closePopover(e.currentTarget); if (WEB) setPaid(true); else setSharing(true); }}>
                <Icon icon={Share08Icon} /> Share
              </button>
              <CoffeeLink />
              <button type="button" className="button-subtle" onClick={(e) => { closePopover(e.currentTarget); setAbout(true); }}>
                <Icon icon={InformationCircleIcon} /> About and credits
              </button>
              <button type="button" className="button-subtle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <Icon icon={themeIcon} /> {themeLabel}
              </button>
              <p className="popover-note">
                Version {version}
              </p>
            </Popover>
          ) : (
            <>
              <CoffeeLink />
              <button type="button" className="button-subtle" onClick={() => (WEB ? setPaid(true) : setSharing(true))}>
                <Icon icon={Share08Icon} /> Share
              </button>
              <button type="button" className="button-subtle button-icon" aria-label="About and credits" title="About and credits" onClick={() => setAbout(true)}>
                <Icon icon={InformationCircleIcon} />
              </button>
              <button type="button" className="button-subtle button-icon" aria-label={themeLabel} title={themeLabel} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <Icon icon={themeIcon} />
              </button>
            </>
          )}
          <button type="button" className="button-primary" onClick={() => setCreating(true)}>
            <Icon icon={Add01Icon} /> Create
          </button>
        </div>
        {narrow && (
          <div className="bar-row">
            {tabs}
            {switcher}
          </div>
        )}
      </header>

      <div className="toolbar" role="search">
        <div className="search">
          <Icon icon={Search01Icon} />
          <input type="search" aria-label="Search tasks" placeholder="Search" value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
        </div>
        {narrow ? (
          <Popover
            label={filterCount ? `Filter, ${filterCount} on` : "Filter"}
            className="filter-button"
            trigger={<><Icon icon={FilterIcon} /> Filter{filterCount > 0 && <span className="count">{filterCount}</span>}</>}
          >
            {filterControls}
            {view === "board" && grouping}
            {view === "timeline" && scale}
          </Popover>
        ) : (
          filterControls
        )}
        <span className="sr-only" role="status">{filtering ? `${visible.size} matching tasks` : ""}</span>
        {!narrow && view === "board" && <div className="actions">{grouping}</div>}
        {!narrow && view === "timeline" && <div className="actions">{scale}</div>}
        {!narrow && view === "graph" && (
          <div className="actions">
            <button type="button" className="button-subtle" onClick={tidy} disabled={!canTidy}>
              <Icon icon={tidyIcon} /> {tidyLabel}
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
                  <button type="button" className="button-subtle heading-end" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
                </>
              }
            >
              <textarea
                ref={source}
                id="source"
                name="source"
                value={text}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                aria-describedby="source-messages"
                aria-invalid={graph.errors.length > 0 || !!graph.unsupported}
                placeholder={"flowchart LR\n    a[Design] --> b[Build]"}
                onChange={(e) => setText(e.target.value)}
                onPaste={() => {
                  pasted.current = true;
                  setFrameRequest((n) => n + 1);
                }}
              />
              <FlowchartProblems
                graph={graph}
                looped={looped.map((id) => labels.get(id)!)}
                onGoToLine={goToLine}
                onUseExample={useExample}
              />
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
                onGroup={assignGroup}
                frameRequest={frameRequest}
              />
              {narrow && (
                <div className="controls tidy">
                  <button type="button" aria-label={tidyLabel} title={tidyLabel} onClick={tidy} disabled={!canTidy}>
                    <Icon icon={tidyIcon} size={20} />
                  </button>
                </div>
              )}
              {graph.tasks.length === 0 && (
                <div className="empty">
                  <h2>{graph.unsupported ? "No flowchart to show" : "No tasks yet"}</h2>
                  <p>
                    {graph.unsupported
                      ? `The text panel holds a ${graph.unsupported}. Graph Tree reads flowcharts only.`
                      : "Create a task, or add a Mermaid flowchart in the text panel."}
                  </p>
                  {/* Only offered when there is no text it could overwrite. */}
                  {!text.trim() && (
                    <button type="button" onClick={() => { patch((p) => ({ text: SAMPLE, positions: {}, details: { ...SAMPLE_DETAILS, ...p.details } })); setFrameRequest((n) => n + 1); }}>
                      Load example
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}
        {view === "board" && (
          <KanbanView {...shared} visible={boardVisible} group={group} onDelete={remove} onAdd={(label, extra) =>
              // A task added while looking at the sprint belongs to it.
              create(label, undefined, undefined, sprintOnly && active ? { ...extra, details: { ...extra.details, sprint: active.id } } : extra)
            }
          />
        )}
        {view === "list" && <ListView {...shared} />}
        {view === "timeline" && <TimelineView {...shared} sprints={sprints} zoom={zoom} onDates={setDates} />}
        {view === "backlog" && (
          <BacklogView
            {...shared}
            sprints={sprints}
            onAssign={toSprint}
            onAdd={(label, sprint) =>
              create(label, undefined, undefined, { stage: "todo", details: sprint ? { sprint } : {} })
            }
            onAddSprint={() => commit(addSprint(latest.current, newId()))}
            onEditSprint={(id, change) => commit(updateSprint(latest.current, id, change))}
            onStartSprint={(id) => sprintChange(`Started ${sprintName(id)}`, (p) => startSprint(p, id, today()))}
            onCompleteSprint={finishSprint}
            onRemoveSprint={(id) => sprintChange(`Deleted ${sprintName(id)}`, (p) => removeSprint(p, id))}
          />
        )}
      </main>

      {sharing && (
        <ShareDialog
          projectId={initial.id}
          prepare={() => saved("Unable to share yet")}
          onClose={() => setSharing(false)}
        />
      )}
      {paid && <PaidDialog onExport={exportProject} onClose={() => setPaid(false)} />}
      {incoming && (
        <ReplaceDialog
          name={incoming.name}
          onExport={exportProject}
          onReplace={() => void replaceProject(incoming)}
          onClose={() => setIncoming(null)}
        />
      )}
      {about && <AboutDialog version={version} onClose={() => setAbout(false)} />}
      {creating && <CreateDialog onCreate={create} onClose={() => setCreating(false)} />}
      {openId && status.has(openId) ? (
        <TaskDialog
          id={openId}
          graph={graph}
          status={status}
          details={details[openId] ?? {}}
          sprints={sprints}
          onUpdate={update}
          onStage={stage}
          onRename={rename}
          onGroup={assignGroup}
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
        <div className="modal-body">
          <h2 id="create-title">Create task</h2>
          <label>
            Summary
            <input name="name" autoFocus autoComplete="off" required />
          </label>
        </div>
        <div className="modal-footer">
          <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Cancel</button>
          <button type="submit" className="button-primary">Create task</button>
        </div>
      </form>
    </dialog>
  );
}
