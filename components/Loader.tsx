"use client";

import { useEffect, useState } from "react";
import { isProject, type Project } from "@/lib/project";
import { SAMPLE } from "@/lib/sample";
import Workspace from "./Workspace";

/** Where earlier versions kept the board. Read once, to move it into the database. */
const OLD_KEY = "graph-tree:v1";

export type Loaded = { project: Project; revision: number; needsSave: boolean };

async function load(): Promise<Loaded> {
  const response = await fetch("/api/project", { cache: "no-store" });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
  const { data, revision } = await response.json();
  if (data) return { project: data, revision, needsSave: false };

  let old: unknown;
  try {
    old = { positions: {}, details: {}, ...JSON.parse(localStorage.getItem(OLD_KEY) ?? "null") };
  } catch {}
  const { text, positions, details } = isProject(old) ? old : { text: SAMPLE, positions: {}, details: {} };
  return { project: { text, positions, details }, revision, needsSave: true };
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

  if (loaded) return <Workspace initial={loaded} version={version} />;
  // Editing stays unavailable until loading works, so nothing can overwrite the database.
  return (
    <div className="loading" role={error ? "alert" : "status"}>
      {error ? (
        <>
          <p>Unable to load your board. {error}</p>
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
