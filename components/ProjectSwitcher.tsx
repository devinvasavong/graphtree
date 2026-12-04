"use client";

import { Add01Icon, ArrowDown01Icon, Delete02Icon, Download01Icon, PencilEdit02Icon, Tick02Icon, Upload01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import type { ProjectInfo } from "@/lib/project";
import { Icon } from "./Icon";
import { closePopover, Popover } from "./Popover";

type Props = {
  current: string;
  projects: ProjectInfo[];
  onOpen: (id: string) => void;
  onCreate: (name: string) => Promise<void>;
  onRename: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
  onExport: () => void;
  onImport: (file: File) => Promise<void>;
  /** Set on the website, where a new project isn't part of the free version. */
  onUpgrade?: () => void;
};

export function ProjectSwitcher({ current, projects, onOpen, onCreate, onRename, onDelete, onExport, onImport, onUpgrade }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<"new" | "rename" | "delete" | null>(null);
  const name = projects.find((p) => p.id === current)!.name;
  const show = (which: typeof dialog, from: HTMLElement) => {
    closePopover(from);
    setDialog(which);
  };

  return (
    <>
      <Popover
        label={`Project: ${name}`}
        className="button-subtle project-button"
        trigger={<><span>{name}</span> <Icon icon={ArrowDown01Icon} size={16} /></>}
      >
        <ul className="project-list">
          {projects.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="button-subtle"
                aria-current={p.id === current ? "true" : undefined}
                onClick={(e) => {
                  closePopover(e.currentTarget);
                  if (p.id !== current) onOpen(p.id);
                }}
              >
                <span>{p.name}</span>
                {p.id === current && <Icon icon={Tick02Icon} size={16} />}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="button-subtle" onClick={(e) => { if (onUpgrade) { closePopover(e.currentTarget); onUpgrade(); } else show("new", e.currentTarget); }}>
          <Icon icon={Add01Icon} /> New project
        </button>
        <button type="button" className="button-subtle" onClick={(e) => show("rename", e.currentTarget)}>
          <Icon icon={PencilEdit02Icon} /> Rename project
        </button>
        <button type="button" className="button-subtle" onClick={(e) => { closePopover(e.currentTarget); onExport(); }}>
          <Icon icon={Download01Icon} /> Export project
        </button>
        <button type="button" className="button-subtle" onClick={(e) => { closePopover(e.currentTarget); picker.current!.click(); }}>
          <Icon icon={Upload01Icon} /> Import project
        </button>
        {onUpgrade && <p className="popover-note">Saved only in this browser. Export to keep a copy.</p>}
        {projects.length > 1 && (
          <button type="button" className="button-subtle button-danger" onClick={(e) => show("delete", e.currentTarget)}>
            <Icon icon={Delete02Icon} /> Delete project
          </button>
        )}
      </Popover>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        aria-label="Project file to import"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Cleared, so choosing the same file again still imports it.
          e.target.value = "";
          if (file) void onImport(file);
        }}
      />
      {dialog === "new" && (
        <ProjectDialog title="New project" action="Create project" initial="" onSubmit={onCreate} onClose={() => setDialog(null)} />
      )}
      {dialog === "rename" && (
        <ProjectDialog title="Rename project" action="Rename project" initial={name} onSubmit={onRename} onClose={() => setDialog(null)} />
      )}
      {dialog === "delete" && (
        <ProjectDialog title={`Delete “${name}”?`} action="Delete project" onSubmit={onDelete} onClose={() => setDialog(null)} />
      )}
    </>
  );
}

/** Asks for a name, or, without `initial`, for a confirmation that deleting is meant. */
function ProjectDialog({ title, action, initial, onSubmit, onClose }: {
  title: string;
  action: string;
  initial?: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const naming = initial !== undefined;
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="project-title" onClose={onClose}>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name")?.toString().trim() ?? "";
          if (busy || (naming && !name)) return;
          setBusy(true);
          await onSubmit(name);
          // Closed either way: anything outside a modal is inert, including an error message.
          dialog.current?.close();
        }}
      >
        <div className="modal-body">
          <h2 id="project-title">{title}</h2>
          {naming ? (
            <label>
              Name
              <input name="name" defaultValue={initial} maxLength={80} autoFocus autoComplete="off" required />
            </label>
          ) : (
            <p>Its tasks, comments and history are deleted. You can’t undo this.</p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Cancel</button>
          <button type="submit" className={naming ? "button-primary" : "button-destructive"} aria-disabled={busy}>{action}</button>
        </div>
      </form>
    </dialog>
  );
}
