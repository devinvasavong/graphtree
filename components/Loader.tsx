"use client";

import { useEffect, useState } from "react";
import { projectApi } from "@/lib/project-api";
import { isProject, type Project, type ProjectInfo } from "@/lib/project";
import { SAMPLE, SAMPLE_DETAILS } from "@/lib/sample";
import Workspace from "./Workspace";

/** Where earlier versions kept the board. Read once, to move it into the database. */
const OLD_KEY = "graph-tree:v1";

/** The project last open in this browser. */
const LAST_KEY = "graph-tree:project";

export type Loaded = {
  id: string;
  name: string;
  projects: ProjectInfo[];
  project: Project;
  revision: number;
  needsSave: boolean;
};

async function load(): Promise<Loaded> {
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_KEY);
  } catch {}
  const response = await projectApi(last ? `/api/project?id=${encodeURIComponent(last)}` : "/api/project", { cache: "no-store" });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
  const { id, name, projects, data, revision } = await response.json();
  remember(id);
  if (data) return { id, name, projects, project: data, revision, needsSave: false };

  let old: unknown;
  try {
    old = { positions: {}, details: {}, ...JSON.parse(localStorage.getItem(OLD_KEY) ?? "null") };
  } catch {}
  const { text, positions, details } = isProject(old) ? old : { text: SAMPLE, positions: {}, details: SAMPLE_DETAILS };
  return { id, name, projects: [{ id, name }], project: { text, positions, details }, revision, needsSave: true };
}

function remember(id: string) {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {}
}

export default function Loader({ version }: { version: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setLoaded(result),
      (reason: Error) => current && setError(reason.message || "Check that the server is running."),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  if (loaded)
    return (
      <Workspace
        key={loaded.id}
        initial={loaded}
        version={version}
        onOpenProject={(id) => {
          remember(id);
          setLoaded(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  // Editing stays unavailable until loading works, so nothing can overwrite what is saved.
  return (
    <div className="loading" role={error ? "alert" : "status"}>
      {error ? (
        <>
          <p>Unable to load your project. {error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : (
        <p>Loading your board…</p>
      )}
    </div>
  );
}
