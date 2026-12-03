// Parser for the subset of Mermaid flowchart syntax that describes a task graph.

export type Direction = "TB" | "BT" | "LR" | "RL";
export type Task = { id: string; label: string; group?: string };
/** A Mermaid subgraph, such as "Frontend". */
export type Group = { id: string; label: string };
export type Link = { source: string; target: string; label?: string };
export type ParseError = { line: number; message: string };
export type ParsedGraph = {
  direction: Direction;
  tasks: Task[];
  links: Link[];
  /** Only groups that hold at least one task. */
  groups: Group[];
  done: Set<string>;
  /** In progress. */
  active: Set<string>;
  errors: ParseError[];
  /** Set when the text is another kind of Mermaid diagram, such as "sequence diagram". */
  unsupported?: string;
};

const OTHER_DIAGRAMS: Record<string, string> = {
  sequenceDiagram: "sequence diagram", classDiagram: "class diagram", "classDiagram-v2": "class diagram",
  stateDiagram: "state diagram", "stateDiagram-v2": "state diagram", erDiagram: "entity relationship diagram",
  gantt: "Gantt chart", pie: "pie chart", mindmap: "mind map", timeline: "timeline", journey: "user journey",
  gitGraph: "Git graph", quadrantChart: "quadrant chart", requirementDiagram: "requirement diagram", C4Context: "C4 diagram",
};

/** The first line that says anything decides what kind of diagram this is. */
function otherDiagram(text: string): string | undefined {
  const body = text.replace(/^\s*---\n[\s\S]*?\n---\s*\n/, "");
  const first = body.split("\n").map((l) => l.trim()).find((l) => l && !l.startsWith("%%") && !l.startsWith("```"));
  // A following arrow or "&" means it is a task that happens to share the name.
  const word = first && /^([\w-]+)(?:\s+(?![-=&.<])\S.*)?$/.exec(first)?.[1];
  return word && Object.hasOwn(OTHER_DIAGRAMS, word) ? OTHER_DIAGRAMS[word] : undefined;
}

const ID = /^[\p{L}\p{N}_]+(?:[-.][\p{L}\p{N}_]+)*/u;
// Longest openers first, so "([" wins over "(".
const SHAPES: [string, string][] = [
  ["(((", ")))"], ["([", "])"], ["[[", "]]"], ["[(", ")]"], ["((", "))"],
  ["{{", "}}"], ["[/", "/]"], ["[\\", "\\]"], ["[", "]"], ["(", ")"], ["{", "}"], [">", "]"],
];
// "-- text -->", "== text ==>", "-. text .->"
const TEXT_ARROW = /^(?:--(?![->])\s*(.+?)\s*--+[->]|==(?![=>])\s*(.+?)\s*==+[=>]|-\.(?![-.])\s*(.+?)\s*\.+->)/;
const ARROW = /^(?:-\.+->?|--+>|---+|==+>|===+|--+[ox](?=\s))/;
const IGNORED = /^(?:subgraph|end|classDef|style|linkStyle|click|direction|accTitle|accDescr)(?:\s|$)/;
const CLASS_LINE = /^class\s+(.+?)\s+([\w-]+)$/;

const SUBGRAPH = /^subgraph(?:\s+(.*))?$/;

/** The id and title of a "subgraph" line: `subgraph web["Front end"]`, or just `subgraph Front end`. */
export function readSubgraph(statement: string): Group | null {
  const found = SUBGRAPH.exec(statement);
  if (!found) return null;
  const rest = found[1]?.trim() ?? "";
  const titled = /^([^\s["]+)\s*\[(.*)\]$/.exec(rest);
  if (titled) return { id: titled[1], label: cleanLabel(titled[2]) || titled[1] };
  const label = cleanLabel(rest) || "Group";
  return { id: label, label };
}

/** Split a line on ";" outside of quotes and brackets, dropping comments. */
export function splitStatements(line: string): string[] {
  if (line.trim().startsWith("%%")) return [];
  const out: string[] = [];
  let depth = 0;
  let quoted = false;
  let current = "";
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && "[({".includes(char)) depth++;
    else if (!quoted && "])}".includes(char)) depth = Math.max(0, depth - 1);
    if (char === ";" && !quoted && depth === 0) {
      out.push(current);
      current = "";
    } else current += char;
  }
  out.push(current);
  return out.map((s) => s.trim()).filter(Boolean);
}

const cleanLabel = (raw: string) =>
  raw.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/<br\s*\/?>/gi, " ").trim();

export type Ref = { id: string; label?: string; shape?: [string, string]; mark?: string };
export type StatementLink = Link & { arrow: string };

function readNode(input: string): { ref: Ref; rest: string } {
  if (!input) throw new Error("The line stops after an arrow or &. Add a task after it.");
  const id = ID.exec(input)?.[0];
  if (!id) throw new Error("Start each task with a short id made of letters or numbers, like a1.");
  let rest = input.slice(id.length);
  let label: string | undefined;
  let found: [string, string] | undefined;
  const shape = SHAPES.find(([open]) => rest.startsWith(open));
  if (shape) {
    const [open, close] = shape;
    const body = rest.slice(open.length);
    const quoted = /^\s*"[^"]*"\s*/.exec(body)?.[0];
    const end = body.indexOf(close, quoted?.length ?? 0);
    if (end === -1) throw new Error(`The label for ${id} isn’t closed. Add ${close} after it.`);
    label = cleanLabel(body.slice(0, end));
    found = shape;
    rest = body.slice(end + close.length);
  }
  let mark: string | undefined;
  const cls = /^:::([\w-]+)/.exec(rest);
  if (cls) {
    mark = cls[1];
    rest = rest.slice(cls[0].length);
  }
  return { ref: { id, label, shape: found, mark }, rest: rest.trimStart() };
}

/** Read "A & B & C". */
function readGroup(input: string): { refs: Ref[]; rest: string } {
  let { ref, rest } = readNode(input);
  const refs = [ref];
  while (rest.startsWith("&")) {
    ({ ref, rest } = readNode(rest.slice(1).trimStart()));
    refs.push(ref);
  }
  return { refs, rest };
}

function readArrow(input: string): { arrow: string; label?: string; rest: string } {
  const withText = TEXT_ARROW.exec(input);
  if (withText) {
    const label = cleanLabel(withText[1] ?? withText[2] ?? withText[3]);
    const arrow = withText[1] ? "-->" : withText[2] ? "==>" : "-.->";
    return { arrow, label, rest: input.slice(withText[0].length).trimStart() };
  }
  const arrow = ARROW.exec(input);
  if (!arrow) throw new Error("Join tasks with a flowchart arrow, like a --> b.");
  let rest = input.slice(arrow[0].length).trimStart();
  const piped = /^\|([^|]*)\|/.exec(rest);
  if (piped) rest = rest.slice(piped[0].length).trimStart();
  return { arrow: arrow[0], label: piped ? cleanLabel(piped[1]) : undefined, rest };
}

/** Nodes and links in one statement. Throws when it can't be read. */
export function parseStatement(statement: string): { refs: Ref[]; links: StatementLink[] } {
  let group = readGroup(statement);
  const refs = [...group.refs];
  const links: StatementLink[] = [];
  while (group.rest) {
    const arrow = readArrow(group.rest);
    const next = readGroup(arrow.rest);
    for (const from of group.refs)
      for (const to of next.refs)
        links.push({ source: from.id, target: to.id, label: arrow.label, arrow: arrow.arrow });
    refs.push(...next.refs);
    group = next;
  }
  return { refs, links };
}

/** Lines that are not nodes or links. */
export const isDirective = (statement: string) =>
  /^(?:flowchart|graph)(?:\s|$)/.test(statement) || CLASS_LINE.test(statement) || IGNORED.test(statement);

export function parseMermaid(text: string): ParsedGraph {
  let direction: Direction = "TB";
  const tasks = new Map<string, Task>();
  const links = new Map<string, Link>();
  const done = new Set<string>();
  const active = new Set<string>();
  const marks: Record<string, Set<string> | undefined> = { done, active };
  const errors: ParseError[] = [];

  const groups = new Map<string, Group>();
  /** The subgraphs the current line sits inside, outermost first. */
  const open: string[] = [];

  const unsupported = otherDiagram(text);
  if (unsupported) return { direction, tasks: [], links: [], groups: [], done, active, errors, unsupported };

  const add = (ref: Ref) => {
    const task = tasks.get(ref.id) ?? { id: ref.id, label: ref.id };
    if (ref.label) task.label = ref.label;
    // The first subgraph that names a task keeps it; a nested one is the innermost.
    if (open.length) task.group ??= open.at(-1);
    tasks.set(ref.id, task);
    if (ref.mark) marks[ref.mark]?.add(ref.id);
  };

  text.split("\n").forEach((line, index) => {
    // Tolerate pasting a fenced markdown block.
    if (line.trim().startsWith("```")) return;
    for (const statement of splitStatements(line)) {
      const header = /^(?:flowchart|graph)(?:\s+(TB|TD|BT|LR|RL))?$/.exec(statement);
      if (header) {
        direction = !header[1] || header[1] === "TD" ? "TB" : (header[1] as Direction);
        continue;
      }
      const cls = CLASS_LINE.exec(statement);
      if (cls) {
        cls[1].split(",").forEach((id) => marks[cls[2]]?.add(id.trim()));
        continue;
      }
      const subgraph = readSubgraph(statement);
      if (subgraph) {
        if (!groups.has(subgraph.id)) groups.set(subgraph.id, subgraph);
        open.push(subgraph.id);
        continue;
      }
      if (statement === "end") {
        open.pop();
        continue;
      }
      if (IGNORED.test(statement)) continue;

      try {
        // Parse the whole statement before adding, so a bad line adds nothing.
        const { refs, links: found } = parseStatement(statement);
        refs.forEach(add);
        found.forEach(({ source, target, label }) =>
          links.set(`${source}\n${target}`, { source, target, label }),
        );
      } catch (error) {
        errors.push({ line: index + 1, message: (error as Error).message });
      }
    }
  });

  for (const set of [done, active]) for (const id of set) if (!tasks.has(id)) set.delete(id);
  const used = new Set([...tasks.values()].map((t) => t.group));
  return {
    direction,
    tasks: [...tasks.values()],
    links: [...links.values()],
    groups: [...groups.values()].filter((g) => used.has(g.id)),
    done,
    active,
    errors,
  };
}

/** Add lines at the end, staying inside a markdown fence if the pasted text had one. */
export function appendLines(text: string, lines: string[]): string {
  const body = text.replace(/\s+$/, "");
  const added = lines.join("\n");
  if (!added) return body + "\n";
  return body.endsWith("```") && body.length > 3
    ? `${body.slice(0, -3).replace(/\s+$/, "")}\n${added}\n\`\`\`\n`
    : `${body}\n${added}\n`;
}

/** Rewrite the source so that exactly these tasks are marked done or in progress. */
export function writeMarks(text: string, done: Iterable<string>, active: Iterable<string>): string {
  const isMark = (s: string) => ["done", "active"].includes(CLASS_LINE.exec(s)?.[2] ?? "");
  const kept = text.split("\n").flatMap((raw) => {
    const line = raw.replace(/:::(?:done|active)(?![\w-])/g, "");
    const statements = splitStatements(line);
    if (!statements.some(isMark)) return [line];
    const rest = statements.filter((s) => !isMark(s));
    return rest.length ? [rest.join("; ")] : [];
  });
  const lines = [["done", [...done]], ["active", [...active]]] as const;
  return appendLines(
    kept.join("\n"),
    lines.flatMap(([name, ids]) => (ids.length ? [`    class ${ids.join(",")} ${name}`] : [])),
  );
}
