"use client";

import { formatDay, type Details } from "@/lib/details";
import type { ParsedGraph } from "@/lib/mermaid";
import { STATUS_LABEL, type Stage, type Status } from "@/lib/status";
import { Avatar, PriorityIcon, TypeIcon } from "./Badges";
import { Lozenge } from "./Lozenge";

type Props = {
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Record<string, Details>;
  visible: Set<string>;
  onStage: (id: string, stage: Stage) => void;
  onOpen: (id: string) => void;
  readOnly?: boolean;
};

export function ListView({ graph, status, details, visible, onStage, onOpen, readOnly }: Props) {
  return (
    <div className="list" role="region" aria-label="Task list" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {["Type", "Key", "Summary", "Group", "Status", "Move to", "Assignee", "Priority", "Due"].filter((name) => !readOnly || name !== "Move to").map((name) => (
              <th key={name} scope="col">{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {graph.tasks.filter((t) => visible.has(t.id)).map((task) => {
            const info = details[task.id] ?? {};
            const state = status.get(task.id)!;
            return (
              <tr key={task.id}>
                <td><TypeIcon type={info.type} /></td>
                <td><code className="key">{task.id}</code></td>
                <td>
                  <button type="button" className="button-link" onClick={() => onOpen(task.id)}>{task.label}</button>
                </td>
                <td>{graph.groups.find((g) => g.id === task.group)?.label}</td>
                <td><Lozenge status={state} /></td>
                {!readOnly && (
                  <td>
                    <select
                      aria-label={`Move ${task.label} to`}
                      value={state === "blocked" ? "todo" : state}
                      onChange={(e) => onStage(task.id, e.target.value as Stage)}
                    >
                      {(["todo", "progress", "done"] as const).map((value) => (
                        <option key={value} value={value}>{STATUS_LABEL[value]}</option>
                      ))}
                    </select>
                  </td>
                )}
                <td>{info.assignee?.trim() && <Avatar name={info.assignee.trim()} />}</td>
                <td>{info.priority && <PriorityIcon priority={info.priority} />}</td>
                <td>{info.due && formatDay(info.due)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
