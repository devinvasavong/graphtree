/** Graph edits expressed as changes to the Mermaid text, leaving other lines as they were. */
import {
  appendLines,
  isDirective,
  parseMermaid,
  parseStatement,
  readSubgraph,
  splitStatements,
  writeMarks,
  type Ref,
  type StatementLink,
} from "./mermaid.ts";

const clean = (label: string) => label.replace(/"/g, "'").replace(/[\r\n|]+/g, " ").trim();
const declare = (ref: Ref) =>
  ref.label && ref.shape ? `${ref.id}${ref.shape[0]}"${clean(ref.label)}"${ref.shape[1]}` : ref.id;

type Change = {
  affects: (refs: Ref[], links: StatementLink[]) => boolean;
  ref?: (ref: Ref) => Ref | null;
  link?: (link: StatementLink) => boolean;
};

/** Re-express only the affected statements as one declaration or link per line. */
function rewrite(text: string, change: Change): string {
  const before = parseMermaid(text);
  /** Bare ids written by this rewrite. Each is only needed if nothing else names the task. */
  const bare: { line: number; id: string }[] = [];
  let count = 0;
  let depth = 0;
  const lines = text.split("\n").flatMap((line) => {
    const indent = /^\s*/.exec(line)![0] || "    ";
    if (line.trim().startsWith("```")) {
      count++;
      return [line];
    }
    let touched = false;
    const out = splitStatements(line).flatMap((statement) => {
      if (readSubgraph(statement)) depth++;
      else if (statement === "end") depth--;
      if (isDirective(statement)) return [statement];
      let parsed;
      try {
        parsed = parseStatement(statement);
      } catch {
        return [statement];
      }
      if (!change.affects(parsed.refs, parsed.links)) return [statement];
      touched = true;
      const refs = parsed.refs.flatMap((r) => (change.ref ? change.ref(r) ?? [] : r));
      const alive = new Set(refs.map((r) => r.id));
      const links = parsed.links.filter(
        (l) => alive.has(l.source) && alive.has(l.target) && (change.link?.(l) ?? true),
      );
      const linked = new Set(links.flatMap((l) => [l.source, l.target]));
      return [
        ...refs.filter((r) => r.label || !linked.has(r.id)).map(declare),
        ...links.map((l) => `${l.source} ${l.arrow}${l.label ? `|${l.label}|` : ""} ${l.target}`),
      ];
    });
    const result = touched ? [...new Set(out)].map((s) => indent + s) : [line];
    if (touched && depth <= 0)
      result.forEach((s, i) => {
        const id = s.trim();
        if (parseMermaid(id).tasks[0]?.id === id) bare.push({ line: count + i, id });
      });
    count += result.length;
    return result;
  });
  const generated = new Set(bare.map((b) => b.line));
  const named = new Set(parseMermaid(lines.filter((_, i) => !generated.has(i)).join("\n")).tasks.map((t) => t.id));
  const redundant = new Set(bare.flatMap(({ line, id }) => (named.has(id) ? [line] : (named.add(id), []))));
  return writeMarks(lines.filter((_, i) => !redundant.has(i)).join("\n"), before.done, before.active);
}

export function nextId(taken: Iterable<string>): string {
  let highest = 0;
  for (const id of taken) highest = Math.max(highest, Number(/^t(\d+)$/.exec(id)?.[1] ?? 0));
  return `t${highest + 1}`;
}

export function addTask(text: string, id: string, label: string): string {
  const body = text.trim() ? text : "flowchart LR";
  return appendLines(body, [`    ${id}["${clean(label) || id}"]`]);
}

/** Why `source` can't block `target`, or null when the link is allowed. */
export function linkProblem(text: string, source: string, target: string): string | null {
  const { links, tasks } = parseMermaid(text);
  const name = (id: string) => tasks.find((t) => t.id === id)?.label ?? id;
  if (source === target) return "A task can’t block itself.";
  if (links.some((l) => l.source === source && l.target === target))
    return `${name(source)} already blocks ${name(target)}.`;
  const queue = [target];
  const seen = new Set<string>();
  while (queue.length) {
    const id = queue.pop()!;
    if (id === source) return `That link would make a loop: ${name(target)} already leads to ${name(source)}.`;
    if (seen.has(id)) continue;
    seen.add(id);
    queue.push(...links.filter((l) => l.source === id).map((l) => l.target));
  }
  return null;
}

export const addLink = (text: string, source: string, target: string) =>
  appendLines(text, [`    ${source} --> ${target}`]);

export const removeLink = (text: string, source: string, target: string) =>
  rewrite(text, {
    affects: (_, links) => links.some((l) => l.source === source && l.target === target),
    link: (l) => l.source !== source || l.target !== target,
  });

export function removeTask(text: string, id: string): string {
  // A removed task can orphan a neighbour that was only named in the same line; keep those.
  const next = rewrite(text, {
    affects: (refs) => refs.some((r) => r.id === id),
    ref: (r) => (r.id === id ? null : r),
  });
  const directive = new RegExp(`^\\s*(?:style|click)\\s+${id.replace(/[.-]/g, "\\$&")}(?:\\s|$)`);
  const kept = next.split("\n").filter((line) => !directive.test(line)).join("\n");
  const { done, active } = parseMermaid(text);
  done.delete(id);
  active.delete(id);
  return writeMarks(kept, done, active);
}

export function renameTask(text: string, id: string, label: string): string {
  const name = clean(label);
  if (!name) return text;
  let declared = false;
  const next = rewrite(text, {
    affects: (refs) => refs.some((r) => r.id === id && r.label),
    ref: (r) => {
      if (r.id !== id || !r.label) return r;
      declared = true;
      return { ...r, label: name };
    },
  });
  return declared ? next : appendLines(next, [`    ${id}["${name}"]`]);
}

/** Put a task in the group with this name, creating it if needed. A blank name takes it out of its group. */
export function setGroup(text: string, id: string, name: string): string {
  const label = clean(name);
  const before = parseMermaid(text);
  const task = before.tasks.find((t) => t.id === id);
  if (!task) return text;
  const same = (a: string) => a.toLowerCase() === label.toLowerCase();
  const target = label ? before.groups.find((g) => same(g.label)) : undefined;
  const current = before.groups.find((g) => g.id === task.group);
  if (label ? current && same(current.label) : !current) return text;
  const groupOf = new Map(before.tasks.map((t) => [t.id, t.group]));

  // "subgraph", a task and "end" can share a line; give each its own so blocks can be edited.
  const lines = text.replace(/\s+$/, "").split("\n").flatMap((line) => {
    const statements = splitStatements(line);
    if (statements.length < 2 || !statements.some((s) => s === "end" || readSubgraph(s))) return [line];
    const indent = /^\s*/.exec(line)![0];
    return statements.map((s) => indent + s);
  });

  // Take the task out of every block, moving any line that also says something else above them.
  type Block = { id: string; lines: string[] };
  const out: string[] = [];
  const stack: Block[] = [];
  let moved: string[] = [];
  const emit = (line: string) => (stack.at(-1)?.lines ?? out).push(line);
  for (const line of lines) {
    const statements = splitStatements(line);
    const opened = statements.length === 1 ? readSubgraph(statements[0]) : null;
    if (opened) {
      stack.push({ id: opened.id, lines: [line] });
      continue;
    }
    const block = stack.at(-1);
    if (block && statements.length === 1 && statements[0] === "end") {
      stack.pop();
      if (target && block.id === target.id) {
        block.lines.push(`${/^\s*/.exec(line)![0]}    ${id}`);
        target.id = "";
      }
      // A block left with nothing in it goes.
      const empty = block.lines.slice(1).every((l) => !l.trim() || l.trim().startsWith("direction "));
      if (!empty) [...block.lines, line].forEach(emit);
      if (!stack.length) {
        out.splice(out.length - (empty ? 0 : block.lines.length + 1), 0, ...moved);
        moved = [];
      }
      continue;
    }
    let refs: Ref[] = [];
    if (block)
      refs = statements.flatMap((s) => {
        if (isDirective(s)) return [];
        try {
          return parseStatement(s).refs;
        } catch {
          return [];
        }
      });
    if (!block || !refs.some((r) => r.id === id)) {
      emit(line);
      continue;
    }
    const indent = /^\s*/.exec(line)![0];
    // A line that only names the task can simply go.
    if (line.trim() !== id) moved.push(`    ${line.trim()}`);
    for (const other of new Set(refs.map((r) => r.id)))
      if (other !== id && groupOf.get(other) === block.id) block.lines.push(indent + other);
  }
  // Unclosed blocks are kept as written.
  stack.forEach((block) => out.push(...block.lines));
  out.push(...moved);

  let next = out.join("\n") + "\n";
  const added = target ? target.id === "" : false;
  if (label && !added) {
    const taken = new Set([...before.tasks.map((t) => t.id), ...before.groups.map((g) => g.id)]);
    let n = 1;
    while (taken.has(`g${n}`) || new RegExp(`^\\s*subgraph\\s+g${n}\\b`, "m").test(next)) n++;
    next = appendLines(next, [`    subgraph g${n}["${label}"]`, `        ${id}`, "    end"]);
  }
  return next;
}
