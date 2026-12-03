import type { Direction } from "./mermaid.ts";

export type Point = { x: number; y: number };
export type Box = Point & { width: number; height: number };
export type Size = { width: number; height: number };
/** screen = world * k + (x, y) */
export type View = Point & { k: number };

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2;
const MARGIN = 48;

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

/** Zoom while keeping the world point under `at` (screen coordinates) still. */
export function zoomAt(view: View, at: Point, factor: number): View {
  const k = clampZoom(view.k * factor);
  const ratio = k / view.k;
  return { k, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio };
}

export function bounds(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

/**
 * Frame the boxes. When they can't fit without dropping below `minZoom`, keep
 * that zoom and center on `focus`, without scrolling past the graph's edges.
 */
export function frame(boxes: Box[], screen: Size, minZoom: number, focus?: Box): View {
  if (!boxes.length) return { x: 0, y: 0, k: 1 };
  const all = bounds(boxes);
  const room = { width: screen.width - MARGIN * 2, height: screen.height - MARGIN * 2 };
  const k = clampZoom(
    Math.max(minZoom, Math.min(1, room.width / all.width, room.height / all.height)),
  );
  const axis = (start: number, length: number, view: number, target: number) => {
    if (length * k <= view - MARGIN * 2) return (view - length * k) / 2 - start * k;
    const centered = view / 2 - target * k;
    return Math.min(MARGIN - start * k, Math.max(view - MARGIN - (start + length) * k, centered));
  };
  const at = focus ?? all;
  return {
    k,
    x: axis(all.x, all.width, screen.width, at.x + at.width / 2),
    y: axis(all.y, all.height, screen.height, at.y + at.height / 2),
  };
}

/** Pan just far enough that the box is on screen. */
export function reveal(view: View, box: Box, screen: Size): View {
  const shift = (from: number, length: number, limit: number) => {
    if (from < 16) return 16 - from;
    if (from + length > limit - 16) return Math.max(16 - from, limit - 16 - from - length);
    return 0;
  };
  const dx = shift(box.x * view.k + view.x, box.width * view.k, screen.width);
  const dy = shift(box.y * view.k + view.y, box.height * view.k, screen.height);
  return dx || dy ? { ...view, x: view.x + dx, y: view.y + dy } : view;
}

/** Right-angled connector from the source's leading side to the target's trailing side. */
export function connector(from: Box, to: Box, direction: Direction) {
  const horizontal = direction === "LR" || direction === "RL";
  const sign = direction === "LR" || direction === "TB" ? 1 : -1;
  const port = (box: Box, side: number): Point =>
    horizontal
      ? { x: box.x + (box.width * (1 + side)) / 2, y: box.y + box.height / 2 }
      : { x: box.x + box.width / 2, y: box.y + (box.height * (1 + side)) / 2 };
  const a = port(from, sign);
  const b = port(to, -sign);
  const mid = horizontal ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
  const path = horizontal
    ? `M${a.x} ${a.y}H${mid}V${b.y}H${b.x}`
    : `M${a.x} ${a.y}V${mid}H${b.x}V${b.y}`;
  const back = horizontal ? { x: b.x - 8 * sign, y: b.y } : { x: b.x, y: b.y - 8 * sign };
  const spread = horizontal ? { x: 0, y: 5 } : { x: 5, y: 0 };
  const head = `M${b.x} ${b.y}L${back.x + spread.x} ${back.y + spread.y}L${back.x - spread.x} ${back.y - spread.y}Z`;
  const label = horizontal ? { x: mid, y: (a.y + b.y) / 2 } : { x: (a.x + b.x) / 2, y: mid };
  return { path, head, label };
}
