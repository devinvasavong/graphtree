"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  projectId: string;
  /** Writes pending changes first, so a new project exists before it is shared. */
  prepare: () => Promise<boolean>;
  onClose: () => void;
};

/** `undefined` while loading, `null` when the project isn't shared. */
type Token = string | null | undefined;

export function ShareDialog({ projectId, prepare, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [token, setToken] = useState<Token>(undefined);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const link = token ? `${location.origin}/share#${token}` : "";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  useEffect(() => {
    fetch(`/api/share?id=${projectId}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setToken((await response.json()).token);
      })
      .catch(() => setMessage("Unable to check sharing. Check your connection and reopen this window."));
  }, [projectId]);

  const change = async (method: "POST" | "DELETE") => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const response = (await prepare())
      ? await fetch("/api/share", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: projectId }),
        }).catch(() => null)
      : null;
    if (!response?.ok) setMessage("Unable to change sharing. Check your connection and try again.");
    else if (method === "DELETE") {
      setToken(null);
      setMessage("Sharing is off. The old link no longer works.");
    } else setToken((await response.json()).token);
    setBusy(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied.");
    } catch {
      setMessage("Unable to copy. Select the link and copy it yourself.");
    }
  };

  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="share-title" onClose={onClose}>
      <div className="modal-body">
        <h2 id="share-title">Share a read-only link</h2>
        <p>
          Anyone with the link can see this project’s tasks, statuses, descriptions, subtasks, assignees and dates.
          Comments and history stay private. Nobody can change anything.
        </p>
        {token && (
          <>
            <label>
              Link
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
            {local && <p className="subtle">This address only works on this computer. Share from your server’s public address.</p>}
            {!local && <p className="subtle">If this server has a password, viewers need it too.</p>}
          </>
        )}
        <p role="status">{message}</p>
      </div>
      <div className="modal-footer">
        {token && (
          <button type="button" className="button-subtle button-danger modal-start" aria-disabled={busy} onClick={() => void change("DELETE")}>
            Stop sharing
          </button>
        )}
        <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Close</button>
        {token ? (
          <button type="button" className="button-primary" onClick={() => void copy()}>Copy link</button>
        ) : (
          <button type="button" className="button-primary" disabled={token === undefined} aria-disabled={busy} onClick={() => void change("POST")}>
            Create link
          </button>
        )}
      </div>
    </dialog>
  );
}
