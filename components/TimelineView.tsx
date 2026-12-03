"use client";

import { Alert02Icon, Calendar03Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import { formatDay, type Details } from "@/lib/details";
import type { ParsedGraph, Task } from "@/lib/mermaid";
import type { Sprint } from "@/lib/sprints";
import { STATUS_LABEL, type Status } from "@/lib/status";
import { conflicts, fromDay, spanOf, toDay, visibleRange, weekday, type Span } from "@/lib/timeline";
import { TypeIcon } from "./Badges";
import { Icon } from "./Icon";

export type Zoom = "weeks" | "months";

type Props = {
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Record<string, Details>;
  visible: Set<string>;
  sprints: Sprint[];
  zoom: Zoom;
  onOpen: (id: string) => void;
  /** `announce` offers Undo; keyboard nudges skip it. */
  onDates: (id: string, start: string, due: string, announce: boolean) => void;
};

const DAY_WIDTH = { weeks: 28, months: 8 };
type Drag = { id: string; edge: "move" | "end"; from: number; span: Span; days: number };

export function TimelineView({ graph, status, details, visible, sprints, zoom, onOpen, onDates }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragged = useRef(false);
  const today = toDay(new Date().toLocaleDateString("en-CA"))!;
  const spans = new Map(graph.tasks.flatMap((t) => {
    const span = spanOf(details[t.id]);
    return span ? [[t.id, span] as const] : [];
  }));
  const range = visibleRange([...spans.values()], today);
  const width = DAY_WIDTH[zoom];
  const total = (range.end - range.start + 1) * width;
  const x = (day: number) => (day - range.start) * width;
  const clash = conflicts(graph.links, details);
  const labels = new Map(graph.tasks.map((t) => [t.id, t.label]));

  const weeks = Array.from({ length: Math.ceil((range.end - range.start + 1) / 7) }, (_, i) => range.start + i * 7);
  const monthName = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric", timeZone: "UTC" });
  // Each month starts where its first day is, so the labels line up with the dates below.
  const months: { day: number; name: string }[] = [];
  for (let day = range.start; day <= range.end; day++)
    if (day === range.start || fromDay(day).endsWith("-01")) months.push({ day, name: monthName.format(day * 86_400_000) });

  // Start with today in view, a little in from the left.
  useEffect(() => {
    scroller.current!.scrollLeft = Math.max(0, (today - range.start - 3) * width);
    // Only when the scale changes; editing dates must not move the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  const shown = graph.tasks.filter((t) => visible.has(t.id));
  const byStart = (a: Task, b: Task) => (spans.get(a.id)?.start ?? Infinity) - (spans.get(b.id)?.start ?? Infinity) || 0;
  const sections = [...graph.groups, { id: "", label: "No group" }]
    .map((g) => ({ ...g, tasks: shown.filter((t) => (t.group ?? "") === g.id).sort(byStart) }))
    .filter((g) => g.tasks.length);

  /** Where the bar is drawn, following a drag in progress. */
  const preview = (id: string, span: Span): Span => {
    if (drag?.id !== id) return span;
    return drag.edge === "move"
      ? { start: span.start + drag.days, end: span.end + drag.days }
      : { start: span.start, end: Math.max(span.start, span.end + drag.days) };
  };
  const save = (id: string, span: Span, announce: boolean) => onDates(id, fromDay(span.start), fromDay(span.end), announce);

  /** Five days, starting today or the day after the last scheduled blocker. */
  const schedule = (id: string) => {
    const ends = graph.links.filter((l) => l.target === id).flatMap((l) => spans.get(l.source)?.end ?? []);
    const start = Math.max(today, ...ends.map((end) => end + 1));
    save(id, { start, end: start + 4 }, true);
  };

  const row = (task: Task) => {
    const state = status.get(task.id)!;
    const span = spans.get(task.id);
    const blocker = clash.get(task.id);
    const at = span && preview(task.id, span);
    const dates = at && `${formatDay(fromDay(at.start))} – ${formatDay(fromDay(at.end))}`;
    return (
      <li key={task.id} className="time-row">
        <div className="time-label">
          <TypeIcon type={details[task.id]?.type} />
          <button type="button" className="work-summary" title={task.label} onClick={() => onOpen(task.id)}>{task.label}</button>
          {blocker && (
            <span className="time-warning" title={`Starts before ${labels.get(blocker)} ends`}>
              <Icon icon={Alert02Icon} size={16} />
              <span className="sr-only">Starts before {labels.get(blocker)} ends</span>
            </span>
          )}
        </div>
        <div className="time-track" style={{ width: total }}>
          {span && at ? (
            <button
              type="button"
              className={`time-bar time-${state}${blocker ? " time-clash" : ""}`}
              style={{ translate: `${x(at.start)}px 0`, width: (at.end - at.start + 1) * width }}
              aria-label={`${task.label}, ${STATUS_LABEL[state]}, ${dates}. Arrow keys move it; with Shift they change the end.`}
              title={`${task.label}: ${dates}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                dragged.current = false;
                e.currentTarget.setPointerCapture(e.pointerId);
                const edge = (e.target as HTMLElement).dataset.handle ? "end" : "move";
                setDrag({ id: task.id, edge, from: e.clientX, span, days: 0 });
              }}
              onPointerMove={(e) => {
                if (drag?.id !== task.id) return;
                const days = Math.round((e.clientX - drag.from) / width);
                if (days) dragged.current = true;
                if (days !== drag.days) setDrag({ ...drag, days });
              }}
              onPointerUp={() => {
                if (drag?.id === task.id && drag.days) save(task.id, preview(task.id, span), true);
                setDrag(null);
              }}
              onPointerCancel={() => setDrag(null)}
              onClick={() => {
                if (!dragged.current) onOpen(task.id);
                dragged.current = false;
              }}
              onKeyDown={(e) => {
                const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
                if (!step) return;
                e.preventDefault();
                const next = e.shiftKey
                  ? { start: span.start, end: Math.max(span.start, span.end + step) }
                  : { start: span.start + step, end: span.end + step };
                save(task.id, next, false);
              }}
            >
              <span className="time-handle" data-handle="end" />
            </button>
          ) : (
            <button type="button" className="button-subtle time-add" onClick={() => schedule(task.id)}>
              <Icon icon={Calendar03Icon} size={14} /> Schedule<span className="sr-only"> {task.label}</span>
            </button>
          )}
        </div>
      </li>
    );
  };

  if (!shown.length)
    return <p className="timeline-empty">{graph.tasks.length ? "No work items match the filters." : "No work items yet."}</p>;

  return (
    <div className="timeline" ref={scroller} role="region" aria-label="Timeline" tabIndex={0}>
      <div className="time-sheet">
        {/* Week lines and today, behind every row. */}
        <div className="time-grid" aria-hidden="true" style={{ width: total, backgroundSize: `${7 * width}px 100%` }}>
          <span className="time-today" style={{ translate: `${x(today) + width / 2}px 0` }} />
        </div>
        <div className="time-head">
          <div className="time-label">Work item</div>
          <div className="time-scale" style={{ width: total }} aria-hidden="true">
            {months.map((m) => (
              <span key={m.day} className="time-month" style={{ left: x(m.day) }}>{m.name}</span>
            ))}
            {zoom === "weeks" &&
              weeks.map((day) => (
                <span key={day} className={`time-week${today - day >= 0 && today - day < 7 ? " time-now" : ""}`} style={{ left: x(day), width: 7 * width }}>
                  {Number(fromDay(day).slice(8))}–{Number(fromDay(day + 6 - weekday(day)).slice(8))}
                </span>
              ))}
            {sprints.map((s) => {
              const span = spanOf({ start: s.start, due: s.end });
              return (
                span && (
                  <span key={s.id} className={`time-sprint time-sprint-${s.state}`} style={{ left: x(span.start), width: (span.end - span.start + 1) * width }}>
                    {s.name}
                  </span>
                )
              );
            })}
          </div>
        </div>
        {sections.map((g) => (
          <section key={g.id} aria-label={g.label}>
            {graph.groups.length > 0 && (
              <div className="time-group">
                <h2>{g.label}</h2>
              </div>
            )}
            <ul>{g.tasks.map(row)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
