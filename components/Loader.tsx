"use client";

import { useEffect, useState } from "react";
import { isProject, type Project } from "@/lib/project";
import { SAMPLE } from "@/lib/sample";
import { SignIn } from "./SignIn";
import Workspace from "./Workspace";

/** Where earlier versions kept the board. Read once, to move it into the database. */
const OLD_KEY = "graph-tree:v1";

export type User = { id: string; email: string };
export type Loaded = { project: Project; revision: number; needsSave: boolean; user?: User };

/** Resolves to "signed-out" when this server uses accounts and nobody is signed in. */
async function load(): Promise<Loaded | "signed-out"> {
  const response = await fetch("/api/project", { cache: "no-store" });
  if (response.status === 401 && response.headers.get("content-type")?.startsWith("application/json")) return "signed-out";
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error);
  const { data, revision, user } = await response.json();
  if (data) return { project: data, revision, needsSave: false, user };

  let old: unknown;
  // The browser-only board predates accounts, so it never moves into one.
  try {
    if (user) throw null;
    old = { positions: {}, details: {}, ...JSON.parse(localStorage.getItem(OLD_KEY) ?? "null") };
  } catch {}
  const { text, positions, details } = isProject(old) ? old : { text: SAMPLE, positions: {}, details: {} };
  return { project: { text, positions, details }, revision, needsSave: true, user };
}

export default function Loader({ version }: { version: string }) {
  const [loaded, setLoaded] = useState<Loaded | "signed-out" | null>(null);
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

  if (loaded === "signed-out")
    return (
      <SignIn
        onSignedIn={() => {
          setLoaded(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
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
