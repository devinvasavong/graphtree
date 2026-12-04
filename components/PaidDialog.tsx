"use client";

import { useEffect, useRef } from "react";

/** Shown on the website for anything the free version doesn't include. */
export function PaidDialog({ onExport, onClose }: { onExport: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="paid-title" onClose={onClose}>
      <div className="modal-body">
        <h2 id="paid-title">Coming in a paid plan</h2>
        <p>More projects, cloud saving and share links will need an account and a paid plan. Neither is available yet.</p>
        <p>The free version holds one project, saved only in this browser. Export it to keep a copy.</p>
      </div>
      <div className="modal-footer">
        <button type="button" className="button-subtle modal-start" onClick={onExport}>Export project</button>
        <button type="button" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}

/** The website has one project, so an import takes its place. Asked first. */
export function ReplaceDialog({ name, onExport, onReplace, onClose }: {
  name: string;
  onExport: () => void;
  onReplace: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="replace-title" onClose={onClose}>
      <div className="modal-body">
        <h2 id="replace-title">Replace your project with “{name}”?</h2>
        <p>Your current tasks, comments and history are removed. You can’t undo this.</p>
      </div>
      <div className="modal-footer">
        <button type="button" className="button-subtle modal-start" onClick={onExport}>Export current first</button>
        <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Cancel</button>
        <button type="button" className="button-destructive" onClick={() => { onReplace(); dialog.current!.close(); }}>
          Replace project
        </button>
      </div>
    </dialog>
  );
}
