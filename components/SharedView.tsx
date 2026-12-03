"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDay, PRIORITY_LABEL, TYPE_LABEL, type Details } from "@/lib/details";
import { parseMermaid } from "@/lib/mermaid";
import type { Project } from "@/lib/project";
import { resolveStatus } from "@/lib/status";
import { Graph } from "./Graph";
import { ListView } from "./ListView";
import { Lozenge } from "./Lozenge";

type Shared = { name: string; data: Project };
const none = () => {};

export default function SharedView() {
  const [token, setToken] = useState(() => location.hash.slice(1));
  const [result, setResult] = useState<{ token: string; shared?: Shared; error?: string } | null>(null);

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = localStorage.getItem("graph-tree:theme") === "light" ? "light" : "dark";
    } catch {}
    const changed = () => setToken(location.hash.slice(1));
    addEventListener("hashchange", changed);
    return () => removeEventListener("hashchange", changed);
  }, []);

  useEffect(() => {
    let current = true;
    fetch("/api/share", { headers: { "X-Share-Token": token }, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        if (current) setResult({ token, shared: body });
      })
      .catch((reason: Error) => current && setResult({ token, error: reason.message || "Check your connection and reload." }));
    return () => {
      current = false;
    };
  }, [token]);

  if (result?.token !== token) return <p className="loading" role="status">Loading the project…</p>;
  if (!result.shared)
    return (
      <div className="loading" role="alert">
        <p>Unable to open this project. {result.error}</p>
      </div>
    );
  return <Viewer key={token} {...result.shared} />;
}

function Viewer({ name, data }: Shared) {
  const [view, setView] = useState<"graph" | "list">("graph");
  const [openId, setOpenId] = useState<string | null>(null);
  const graph = useMemo(() => parseMermaid(data.text), [data.text]);
  const { status } = useMemo(() => resolveStatus(graph), [graph]);
  const visible = new Set(graph.tasks.map((t) => t.id));
  const shared = { graph, status, details: data.details, visible, onStage: none, onOpen: setOpenId };

  return (
    <div className="app">
      <header className="bar">
        <div className="brand">
          <Image className="logo logo-dark" src="/logo-white.png" alt="Graph Tree" width={128} height={22} loading="eager" />
          <Image className="logo logo-light" src="/logo.png" alt="Graph Tree" width={128} height={22} loading="eager" />
        </div>
        <h1 className="shared-name">{name}</h1>
        <span className="lozenge lozenge-todo">View only</span>
        <nav className="tabs actions" aria-label="Views">
          {(["graph", "list"] as const).map((value) => (
            <button key={value} type="button" aria-current={view === value ? "page" : undefined} onClick={() => setView(value)}>
              {value === "graph" ? "Graph" : "List"}
            </button>
          ))}
        </nav>
      </header>
      <main className="body shared-body">
        {view === "graph" ? (
          <div className="canvas">
            <Graph
              {...shared}
              readOnly
              positions={data.positions}
              onMove={none}
              onCreate={none}
              onLink={none}
              onUnlink={none}
              onDelete={none}
              onGroup={none}
              frameRequest={0}
            />
            {graph.tasks.length === 0 && (
              <div className="empty">
                <h2>No tasks yet</h2>
              </div>
            )}
          </div>
        ) : (
          <ListView {...shared} readOnly />
        )}
      </main>
      {openId && status.has(openId) && (
        <TaskSummary
          title={graph.tasks.find((t) => t.id === openId)!.label}
          state={status.get(openId)!}
          info={data.details[openId] ?? {}}
          sprint={data.sprints?.find((s) => s.id === data.details[openId]?.sprint)?.name}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function TaskSummary({ title, state, info, sprint, onClose }: {
  title: string;
  state: Parameters<typeof Lozenge>[0]["status"];
  info: Details;
  sprint?: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  const facts = [
    ["Type", TYPE_LABEL[info.type ?? "task"]],
    ["Assignee", info.assignee],
    ["Priority", info.priority && PRIORITY_LABEL[info.priority]],
    ["Sprint", sprint],
    ["Story points", info.points],
    ["Start date", info.start && formatDay(info.start)],
    ["Due date", info.due && formatDay(info.due)],
  ].filter(([, value]) => value);

  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="summary-title" onClose={onClose}>
      <div className="modal-body">
        <h2 id="summary-title">{title}</h2>
        <div><Lozenge status={state} /></div>
        {info.description && <p className="prewrap">{info.description}</p>}
        <dl className="facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {info.subtasks && info.subtasks.length > 0 && (
          <ul aria-label="Subtasks">
            {info.subtasks.map((s) => (
              <li key={s.id}>{s.done ? "☑" : "☐"} {s.text}<span className="sr-only">{s.done ? ", done" : ", not done"}</span></li>
            ))}
          </ul>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}
