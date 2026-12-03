"use client";

import { Add01Icon, FullScreenIcon, Link01Icon, Remove01Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Details } from "@/lib/details";
import { connector, frame, reveal, zoomAt, type Box, type Point, type View } from "@/lib/geometry";
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH } from "@/lib/layout";
import type { ParsedGraph } from "@/lib/mermaid";
import type { Stage, Status } from "@/lib/status";
import { Badges } from "./Badges";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";
import { Lozenge } from "./Lozenge";
import { Menu, type MenuItem } from "./Menu";

export type Positions = Record<string, Point>;

type Props = {
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Record<string, Details>;
  /** Tasks that don't match the current filters are muted. */
  visible: Set<string>;
  positions: Positions;
  onMove: (id: string, to: Point) => void;
  onStage: (id: string, stage: Stage) => void;
  onOpen: (id: string) => void;
  onCreate: (label: string, at?: Point, blockedBy?: string) => void;
  onLink: (source: string, target: string) => void;
  onUnlink: (source: string, target: string) => void;
  onDelete: (id: string) => void;
  /** A blank name takes the task out of its group. */
  onGroup: (id: string, name: string) => void;
  /** Look and open only: no moving, linking, creating or status changes. */
  readOnly?: boolean;
  /** Change this number to re-frame the graph. */
  frameRequest: number;
};

type Gesture = {
  id: number;
  kind: "pan" | "node" | "link";
  node?: string;
  start: Point;
  origin: Point;
  moved: boolean;
};
type Composer = { at: Point; blockedBy?: string };
type OpenMenu = { x: number; y: number; label: string; items: MenuItem[] };

export const NEXT_STAGE = {
  todo: { stage: "progress", label: "Start" },
  progress: { stage: "done", label: "Complete" },
  done: { stage: "todo", label: "Reopen" },
} as const;

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
const READABLE_ZOOM = 0.8;
const GRID = 24;

export function Graph(props: Props) {
  const { graph, status, details, visible, positions, frameRequest, readOnly } = props;
  const { onMove, onStage, onOpen, onCreate, onLink, onUnlink, onDelete, onGroup } = props;
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  /** Animate the view only for button presses, never for drags, wheels or keys. */
  const [smooth, setSmooth] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [linking, setLinking] = useState<string | null>(null);
  const [rubber, setRubber] = useState<Point | null>(null);
  const [composer, setComposer] = useState<Composer | null>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const touches = useRef(new Map<number, Point>());
  const suppressClick = useRef(false);
  const framed = useRef(-1);

  const layout = useMemo(() => layoutGraph(graph, heights), [graph, heights]);
  const boxes = new Map<string, Box>(
    graph.tasks.map((t) => [
      t.id,
      { ...(positions[t.id] ?? layout.get(t.id)!), width: NODE_WIDTH, height: heights[t.id] ?? NODE_HEIGHT },
    ]),
  );
  const labels = new Map(graph.tasks.map((t) => [t.id, t.label]));
  const groupNames = new Map(graph.groups.map((g) => [g.id, g.label]));
  // Drawn around wherever the members are now, so a box follows a dragged card.
  const frames = graph.groups.map((g) => {
    const members = graph.tasks.filter((t) => t.group === g.id).map((t) => boxes.get(t.id)!);
    const x = Math.min(...members.map((b) => b.x)) - 16;
    const y = Math.min(...members.map((b) => b.y)) - 40;
    const width = Math.max(...members.map((b) => b.x + b.width)) + 16 - x;
    const height = Math.max(...members.map((b) => b.y + b.height)) + 16 - y;
    return { ...g, x, y, width, height };
  });
  const names = (ids: string[]) => ids.map((id) => labels.get(id)).join(", ");
  const horizontal = graph.direction === "LR" || graph.direction === "RL";
  const sign = graph.direction === "RL" || graph.direction === "BT" ? -1 : 1;
  // Tab order follows the automatic layout; dragging must not reorder the DOM mid-gesture.
  const ordered = [...graph.tasks].sort((a, b) => {
    const p = layout.get(a.id)!;
    const q = layout.get(b.id)!;
    return horizontal ? (p.x - q.x) * sign || p.y - q.y : (p.y - q.y) * sign || p.x - q.x;
  });
  const source = linking && boxes.has(linking) ? linking : null;

  // Node heights depend on how labels wrap, so the layout uses measured sizes.
  const observer = useRef<ResizeObserver | null>(null);
  const measure = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    observer.current ??= new ResizeObserver((entries) => {
      setHeights((current) => {
        const changed = entries
          .map((e) => e.target as HTMLElement)
          .filter((e) => e.isConnected && current[e.dataset.node!] !== e.offsetHeight);
        if (!changed.length) return current;
        return { ...current, ...Object.fromEntries(changed.map((e) => [e.dataset.node, e.offsetHeight])) };
      });
    });
    const current = observer.current;
    current.observe(element);
    return () => current.unobserve(element);
  }, []);

  // When the text panel opens or closes, the canvas edge moves. Shift the view the other way so
  // cards stay where they are on screen.
  useEffect(() => {
    const element = surface.current!;
    let left = element.getBoundingClientRect().left;
    const resized = new ResizeObserver(() => {
      const next = element.getBoundingClientRect().left;
      const moved = next - left;
      left = next;
      if (!moved) return;
      // Applied before the browser paints, so there is no one-frame jump.
      flushSync(() => {
        setSmooth(false);
        setView((v) => ({ ...v, x: v.x - moved }));
      });
    });
    resized.observe(element);
    return () => resized.disconnect();
  }, []);

  const screen = () => surface.current!.getBoundingClientRect();
  const toWorld = (clientX: number, clientY: number) => {
    const rect = screen();
    return { x: (clientX - rect.left - view.x) / view.k, y: (clientY - rect.top - view.y) / view.k };
  };
  const nodeAt = (clientX: number, clientY: number) =>
    document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-node]")?.dataset.node;

  const fit = (minZoom: number) => {
    const focus = graph.tasks.find((t) => ["progress", "todo"].includes(status.get(t.id)!));
    setView(frame([...boxes.values()], screen(), minZoom, focus && boxes.get(focus.id)));
  };

  // Frame once per request, after every node has been measured.
  useEffect(() => {
    if (framed.current === frameRequest || !graph.tasks.length) return;
    if (graph.tasks.some((t) => !heights[t.id])) return;
    const timer = requestAnimationFrame(() => {
      framed.current = frameRequest;
      setSmooth(false);
      fit(READABLE_ZOOM);
    });
    return () => cancelAnimationFrame(timer);
  });

  // React registers wheel listeners as passive, which would let the page zoom.
  useEffect(() => {
    const element = surface.current!;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : 1;
      const dx = event.deltaX * unit;
      const dy = event.deltaY * unit;
      const rect = element.getBoundingClientRect();
      const at = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      setSmooth(false);
      setView((v) =>
        event.ctrlKey || event.metaKey
          ? zoomAt(v, at, Math.exp(-Math.max(-50, Math.min(50, dy)) * 0.01))
          : { ...v, x: v.x - dx, y: v.y - dy },
      );
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const zoomCenter = (factor: number) => {
    const { width, height } = screen();
    setView((v) => zoomAt(v, { x: width / 2, y: height / 2 }, factor));
  };

  const finishLink = (target: string) => {
    if (source && target !== source) onLink(source, target);
    setLinking(null);
    setRubber(null);
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-overlay]")) return;
    setSmooth(false);
    const point = { x: event.clientX, y: event.clientY };
    // A primary pointer starts a fresh gesture; drop any release that happened off the surface.
    if (event.isPrimary) touches.current.clear();
    touches.current.set(event.pointerId, point);
    suppressClick.current = false;
    if (touches.current.size > 1) {
      gesture.current = null;
      setRubber(null);
      touches.current.forEach((_, id) => surface.current!.setPointerCapture(id));
      return;
    }
    const port = target.closest<HTMLElement>("[data-port]")?.dataset.port;
    if (!port && target.closest("[data-action]")) return;
    const node = port ?? target.closest<HTMLElement>("[data-node]")?.dataset.node;
    const kind = port ? "link" : node && !readOnly ? "node" : "pan";
    const origin = kind === "node" ? boxes.get(node!)! : view;
    gesture.current = { id: event.pointerId, kind, node, start: point, origin, moved: false };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const point = { x: event.clientX, y: event.clientY };
    if (!touches.current.has(event.pointerId)) {
      // In link mode the line follows the pointer between clicks.
      if (source && event.pointerType === "mouse") setRubber(toWorld(point.x, point.y));
      return;
    }

    if (touches.current.size === 2) {
      const [a, b] = [...touches.current.values()];
      touches.current.set(event.pointerId, point);
      const [c, d] = [...touches.current.values()];
      const rect = screen();
      const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2 - rect.left, y: (p.y + q.y) / 2 - rect.top });
      const from = middle(a, b);
      const to = middle(c, d);
      const factor = Math.hypot(c.x - d.x, c.y - d.y) / (Math.hypot(a.x - b.x, a.y - b.y) || 1);
      setView((v) => {
        const next = zoomAt(v, from, factor);
        return { ...next, x: next.x + to.x - from.x, y: next.y + to.y - from.y };
      });
      return;
    }

    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    const dx = point.x - g.start.x;
    const dy = point.y - g.start.y;
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      g.moved = true;
      surface.current!.setPointerCapture(event.pointerId);
      if (g.kind === "link") setLinking(g.node!);
    }
    if (g.kind === "link") setRubber(toWorld(point.x, point.y));
    else if (g.kind === "node") onMove(g.node!, { x: g.origin.x + dx / view.k, y: g.origin.y + dy / view.k });
    else setView((v) => ({ ...v, x: g.origin.x + dx, y: g.origin.y + dy }));
  };

  const onPointerEnd = (event: React.PointerEvent) => {
    touches.current.delete(event.pointerId);
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    suppressClick.current = g.moved;
    if (g.kind !== "link" || !g.moved) return;
    const target = event.type === "pointerup" ? nodeAt(event.clientX, event.clientY) : undefined;
    if (target) return finishLink(target);
    setLinking(null);
    setRubber(null);
    // Dropping a link on empty canvas creates the task it points to.
    if (event.type === "pointerup") setComposer({ at: toWorld(event.clientX, event.clientY), blockedBy: g.node });
  };

  const openMenu = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (readOnly || target.closest("[data-overlay]")) return;
    event.preventDefault();
    // The keyboard menu key reports no pointer position, so anchor to the element.
    const rect = target.getBoundingClientRect();
    const x = event.clientX || rect.left + 16;
    const y = event.clientY || rect.top + 16;
    const node = target.closest<HTMLElement>("[data-node]")?.dataset.node;
    const edge = target.closest<SVGElement>("[data-edge]")?.dataset.edge;
    if (node) {
      const state = status.get(node)!;
      setMenu({
        x,
        y,
        label: `Actions for ${labels.get(node)}`,
        items: [
          { label: "Open task", run: () => onOpen(node) },
          ...(state === "blocked"
            ? []
            : [{ label: `${NEXT_STAGE[state].label} task`, run: () => onStage(node, NEXT_STAGE[state].stage) }]),
          { label: "Link to another task", run: () => setLinking(node) },
          ...frames
            .filter((g) => g.id !== graph.tasks.find((t) => t.id === node)?.group)
            .map((g) => ({ label: `Move to ${g.label}`, run: () => onGroup(node, g.label) })),
          ...(graph.tasks.find((t) => t.id === node)?.group
            ? [{ label: "Remove from group", run: () => onGroup(node, "") }]
            : []),
          { label: "Delete task", run: () => onDelete(node), danger: true },
        ],
      });
    } else if (edge) {
      const [from, to] = edge.split("\n");
      setMenu({
        x,
        y,
        label: "Link actions",
        items: [{ label: `Remove link to ${labels.get(to)}`, run: () => onUnlink(from, to), danger: true }],
      });
    } else {
      const at = toWorld(x, y);
      setMenu({
        x,
        y,
        label: "Graph actions",
        items: [
          { label: "Create task here", run: () => setComposer({ at }) },
          { label: "Fit graph", run: () => fit(0) },
        ],
      });
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if ((event.target as HTMLElement).closest("[data-overlay]")) return;
    const onSurface = event.target === event.currentTarget;
    const node = (event.target as HTMLElement).dataset.select;
    if (event.key === "Escape") {
      setLinking(null);
      setRubber(null);
      return;
    }
    setSmooth(false);
    const way = ARROWS[event.key];
    if (way && node && !readOnly) {
      event.preventDefault();
      const box = boxes.get(node)!;
      const step = event.shiftKey ? 64 : 16;
      const to = { x: box.x + way.x * step, y: box.y + way.y * step };
      onMove(node, to);
      setView((v) => reveal(v, { ...box, ...to }, screen()));
    } else if (way && onSurface) {
      event.preventDefault();
      setView((v) => ({ ...v, x: v.x - way.x * 80, y: v.y - way.y * 80 }));
    } else if (event.key === "+" || event.key === "=") zoomCenter(1.25);
    else if (event.key === "-") zoomCenter(0.8);
    else if (event.key === "0") fit(0);
  };

  /** A line from the link source to the pointer. */
  const preview = () => {
    if (!source || !rubber) return null;
    const box = boxes.get(source)!;
    const { path } = connector(box, { ...rubber, width: 0, height: 0 }, graph.direction);
    return <path className="edge-preview" d={path} />;
  };

  const grid = GRID * view.k;

  return (
    <div className="graph-area">
      <div
        ref={surface}
        className={`surface${source ? " surface-linking" : ""}`}
        role="region"
        aria-label="Task graph"
        id="graph"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        onContextMenu={openMenu}
        onClick={(e) => {
          // A click on empty canvas leaves link mode.
          if (source && !suppressClick.current && !(e.target as HTMLElement).closest("[data-node], [data-overlay]"))
            setLinking(null);
        }}
        onDoubleClick={(e) => {
          if (readOnly || (e.target as HTMLElement).closest("[data-node], [data-overlay]")) return;
          setComposer({ at: toWorld(e.clientX, e.clientY) });
        }}
      >
        <svg className="grid" aria-hidden="true">
          <pattern id="dots" width={grid} height={grid} x={view.x % grid} y={view.y % grid} patternUnits="userSpaceOnUse">
            <rect width="2" height="2" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#dots)" />
        </svg>
        <div
          className={`world${smooth ? " world-smooth" : ""}`}
          style={
            {
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
              // Keeps link handles large enough to hit when zoomed out.
              "--unzoom": Math.min(2.2, Math.max(1, 1 / view.k)),
            } as React.CSSProperties
          }
        >
          {/* Decoration only: each card also says which group it is in. */}
          <div aria-hidden="true">
            {frames.map((g) => (
              <div key={g.id} className="group-box" style={{ width: g.width, height: g.height, transform: `translate(${g.x}px, ${g.y}px)` }}>
                <span>{g.label}</span>
              </div>
            ))}
          </div>
          <svg className="edges" aria-hidden="true">
            {graph.links.map(({ source: from, target: to, label }) => {
              if (from === to) return null;
              const { path, head, label: at } = connector(boxes.get(from)!, boxes.get(to)!, graph.direction);
              const open = status.get(from) === "done";
              return (
                <g key={`${from}\n${to}`} data-edge={`${from}\n${to}`} className={open ? "edge edge-open" : "edge"}>
                  <path className="edge-hit" d={path} />
                  <path className="edge-line" d={path} />
                  <path className="edge-head" d={head} />
                  {label && (
                    <text x={at.x} y={at.y} textAnchor="middle" dominantBaseline="middle">
                      {label}
                    </text>
                  )}
                </g>
              );
            })}
            {preview()}
          </svg>
          <ul>
            {ordered.map((task) => {
              const box = boxes.get(task.id)!;
              const state = status.get(task.id)!;
              const needs = graph.links.filter((l) => l.target === task.id).map((l) => l.source);
              return (
                <li
                  key={task.id}
                  ref={measure}
                  data-node={task.id}
                  className={[
                    "task",
                    `task-${state}`,
                    visible.has(task.id) ? "" : "task-muted",
                    source === task.id ? "task-source" : "",
                  ].join(" ")}
                  style={{ width: NODE_WIDTH, transform: `translate(${box.x}px, ${box.y}px)` }}
                  onFocus={(event) => {
                    if (event.target.matches(":focus-visible")) setView((v) => reveal(v, box, screen()));
                  }}
                  // The whole card opens the task; its title button is the keyboard path.
                  onClick={(event) => {
                    const dragged = suppressClick.current && event.detail > 0;
                    suppressClick.current = false;
                    if (dragged || (event.target as HTMLElement).closest("[data-action]")) return;
                    if (source) finishLink(task.id);
                    else onOpen(task.id);
                  }}
                >
                  <button type="button" className="task-label" data-select={task.id}>
                    {task.label}
                  </button>
                  <p className="sr-only">
                    {state === "blocked" ? `Blocked by ${names(needs)}` : needs.length > 0 && `Follows ${names(needs)}`}
                    {task.group && ` In group ${groupNames.get(task.group)}.`}
                    {!visible.has(task.id) && " Doesn’t match the filters."}
                  </p>
                  <Badges id={task.id} details={details[task.id] ?? {}} />
                  <div className="task-foot">
                    <Lozenge status={state} />
                    {!readOnly && state !== "blocked" && (
                      <button
                        type="button"
                        className="task-action"
                        data-action
                        aria-label={`${NEXT_STAGE[state].label} ${task.label}`}
                        onClick={() => onStage(task.id, NEXT_STAGE[state].stage)}
                      >
                        {NEXT_STAGE[state].label}
                      </button>
                    )}
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      className={`port port-${graph.direction}`}
                      data-action
                      data-port={task.id}
                      aria-label={`Link ${task.label} to another task`}
                      aria-pressed={source === task.id}
                      title="Drag or click to link"
                      onClick={(event) => {
                        const dragged = suppressClick.current && event.detail > 0;
                        suppressClick.current = false;
                        if (!dragged) setLinking(source === task.id ? null : task.id);
                      }}
                    >
                      <Icon icon={Link01Icon} size={14} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {composer && (
          <form
            className="composer"
            data-overlay
            aria-label="Create task"
            style={{
              left: `clamp(8px, ${composer.at.x * view.k + view.x}px, calc(100% - 288px))`,
              top: `clamp(8px, ${composer.at.y * view.k + view.y}px, calc(100% - 96px))`,
            }}
            onSubmit={(event) => {
              event.preventDefault();
              const name = new FormData(event.currentTarget).get("name")!.toString().trim();
              if (!name) return;
              onCreate(name, composer.at, composer.blockedBy);
              setComposer(null);
              surface.current!.focus();
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              setComposer(null);
              surface.current!.focus();
            }}
          >
            <input name="name" aria-label="Task name" placeholder="What needs to be done?" autoFocus autoComplete="off" required />
            <div className="composer-actions">
              <button type="button" className="button-subtle" onClick={() => setComposer(null)}>
                Cancel
              </button>
              <button type="submit" className="button-primary">
                Create
              </button>
            </div>
          </form>
        )}

        {source && (
          <div className="linking" data-overlay role="status">
            <span>Choose the task that {labels.get(source)} blocks</span>
            <button type="button" onClick={() => setLinking(null)}>
              Cancel link
            </button>
          </div>
        )}
      </div>

      <div className="controls" role="group" aria-label="Zoom controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => { setSmooth(true); zoomCenter(1.25); }}>
          <Icon icon={Add01Icon} size={20} />
        </button>
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => { setSmooth(true); zoomCenter(0.8); }}>
          <Icon icon={Remove01Icon} size={20} />
        </button>
        <button
          type="button"
          aria-label="Fit graph"
          title="Fit graph"
          disabled={!graph.tasks.length}
          onClick={() => { setSmooth(true); fit(0); }}
        >
          <Icon icon={FullScreenIcon} size={20} />
        </button>
      </div>

      <div className="graph-help">
        <InfoTip label="How to use the graph">
          <ul>
            {readOnly ? (
              <>
                <li>Select a card to read it.</li>
                <li>Drag to pan. Pinch or Cmd/Ctrl + scroll to zoom.</li>
                <li>Keys: arrows pan, + and − zoom, 0 fits.</li>
              </>
            ) : (
              <>
            <li>Double-click empty space to create a task.</li>
            <li>Drag a card’s link button onto another card, or click it and then the card.</li>
            <li>Right-click a card, a line or empty space for more.</li>
            <li>Drag to pan. Pinch or Cmd/Ctrl + scroll to zoom.</li>
            <li>Keys: arrows pan or move a card, + and − zoom, 0 fits.</li>
              </>
            )}
          </ul>
        </InfoTip>
      </div>

      {menu && <Menu {...menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
