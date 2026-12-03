import dagre from "@dagrejs/dagre";
import type { Point, Size } from "./geometry";
import type { ParsedGraph } from "./mermaid";

export const NODE_WIDTH = 240;
export const NODE_HEIGHT = 112;

export function layoutGraph({ direction, tasks, links, groups }: ParsedGraph, heights: Record<string, number>) {
  const graph = new dagre.graphlib.Graph({ compound: true });
  // Group boxes need room for their padding and title.
  graph.setGraph({ rankdir: direction, nodesep: groups.length ? 56 : 32, ranksep: 72 });
  graph.setDefaultEdgeLabel(() => ({}));
  const size = (id: string): Size => ({ width: NODE_WIDTH, height: heights[id] ?? NODE_HEIGHT });
  tasks.forEach((t) => graph.setNode(t.id, size(t.id)));
  // Prefixed so a group can't collide with a task of the same name.
  groups.forEach((g) => graph.setNode(`group:${g.id}`, {}));
  tasks.forEach((t) => t.group && graph.setParent(t.id, `group:${t.group}`));
  links.forEach((l) => graph.setEdge(l.source, l.target));
  dagre.layout(graph);
  return new Map<string, Point>(
    tasks.map((t) => {
      const { x, y } = graph.node(t.id);
      return [t.id, { x: x - NODE_WIDTH / 2, y: y - size(t.id).height / 2 }];
    }),
  );
}
