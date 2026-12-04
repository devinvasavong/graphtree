"use client";

import { Cancel01Icon, Delete02Icon, Tick02Icon, Unlink01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import {
  formatTime,
  newId,
  PRIORITY_LABEL,
  TYPE_LABEL,
  type Details,
  type Priority,
  type Subtask,
  type WorkType,
} from "@/lib/details";
import type { ParsedGraph } from "@/lib/mermaid";
import type { Sprint } from "@/lib/sprints";
import { STATUS_LABEL, type Stage, type Status } from "@/lib/status";
import { TypeIcon } from "./Badges";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";
import { Lozenge } from "./Lozenge";
import { Toaster, type Notify, type Toast } from "./Toasts";

type Update = (id: string, change: (current: Details) => Details) => void;

type Props = {
  id: string;
  graph: ParsedGraph;
  status: Map<string, Status>;
  details: Details;
  sprints: Sprint[];
  onUpdate: Update;
  onStage: (id: string, stage: Stage) => void;
  onRename: (id: string, name: string) => void;
  onGroup: (id: string, name: string) => void;
  onLink: (source: string, target: string) => void;
  onUnlink: (source: string, target: string) => void;
  onDelete: (id: string) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
  notify: Notify;
  toasts: Toast[];
  onDismiss: (id: string) => void;
};

/** A work item view: content on the left, status and fields on the right. */
export function TaskDialog(props: Props) {
  const { id, graph, status, details, onUpdate, onStage, onOpen, onClose, notify } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const pressedBackdrop = useRef(false);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [invalid, setInvalid] = useState<{ task: string; field: "link" | "comment" } | null>(null);

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  // Following a linked task removes the button that had focus.
  useEffect(() => close.current!.focus(), [id]);

  const labels = new Map(graph.tasks.map((t) => [t.id, t.label]));
  const state = status.get(id)!;
  const own = graph.tasks.find((t) => t.id === id)?.group;
  const group = graph.groups.find((g) => g.id === own)?.label ?? "";
  const set = (change: Partial<Details>) => onUpdate(id, (current) => ({ ...current, ...change }));
  const dismiss = () => dialog.current!.close();
  const blockedBy = graph.links.filter((l) => l.target === id).map((l) => l.source);
  const blocks = graph.links.filter((l) => l.source === id).map((l) => l.target);
  const others = graph.tasks.filter((t) => t.id !== id && !blockedBy.includes(t.id) && !blocks.includes(t.id));

  const isInvalid = (name: "link" | "comment") => invalid?.task === id && invalid.field === name;
  const invalidProps = (name: "link" | "comment") =>
    isInvalid(name) ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};
  const fieldError = (name: "link" | "comment", message: string) =>
    isInvalid(name) && <p id={`${name}-error`} className="field-error">{message}</p>;

  const field = (name: "assignee" | "reporter" | "labels" | "points" | "start" | "due", label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label>
      <span>{label}</span>
      <input name={name} autoComplete="off" value={details[name] ?? ""} onChange={(e) => set({ [name]: e.target.value })} {...extra} />
    </label>
  );

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-label={labels.get(id)}
      onClose={onClose}
      onPointerDown={(e) => (pressedBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="dialog-frame">
        <header className="dialog-header">
          <p className="breadcrumbs">
            <TypeIcon type={details.type} /> <code>{id}</code>
          </p>
          <div className="dialog-tools">
            <button
              type="button"
              className="button-subtle button-icon button-danger"
              aria-label="Delete task"
              title="Delete task"
              onClick={() => props.onDelete(id)}
            >
              <Icon icon={Delete02Icon} />
            </button>
            <button ref={close} type="button" className="button-subtle button-icon" aria-label="Close task" onClick={dismiss}>
              <Icon icon={Cancel01Icon} />
            </button>
          </div>
        </header>

        <div className="dialog-body" key={id}>
          <div className="dialog-main">
            <InlineEdit
              label="Title"
              hideLabel
              value={labels.get(id)!}
              onSave={(name) => name.trim() && name.trim() !== labels.get(id) && props.onRename(id, name)}
            />
            <InlineEdit
              label="Description"
              multiline
              value={details.description ?? ""}
              onSave={(description) => {
                if (description === (details.description ?? "")) return;
                set({ description });
                notify({ kind: "quiet", title: "Description saved" });
              }}
            />

            <Subtasks
              items={details.subtasks ?? []}
              notify={notify}
              onChange={(change) => onUpdate(id, (c) => ({ ...c, subtasks: change(c.subtasks ?? []) }))}
            />

            <section aria-labelledby="linked-title">
              <div className="heading">
                <h3 id="linked-title">Linked tasks</h3>
                <InfoTip label="About linked tasks">A task stays blocked until everything that blocks it is done.</InfoTip>
              </div>
              {[
                { title: "Is blocked by", ids: blockedBy, pair: (other: string) => [other, id] as const },
                { title: "Blocks", ids: blocks, pair: (other: string) => [id, other] as const },
              ].map(
                (group) =>
                  group.ids.length > 0 && (
                    <div key={group.title} className="link-group">
                      <h4>{group.title}</h4>
                      <ul className="rows">
                        {group.ids.map((other) => (
                          <li key={other} className="link-row">
                            <button type="button" className="row-link" onClick={() => onOpen(other)}>
                              <span>{labels.get(other)}</span>
                              <Lozenge status={status.get(other)!} />
                            </button>
                            <button
                              type="button"
                              className="button-subtle button-icon"
                              aria-label={`Remove link with ${labels.get(other)}`}
                              title="Remove link"
                              onClick={() => props.onUnlink(...group.pair(other))}
                            >
                              <Icon icon={Unlink01Icon} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ),
              )}
              <form
                className="add-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  const other = data.get("other")!.toString();
                  if (!other) {
                    setInvalid({ task: id, field: "link" });
                    return event.currentTarget.querySelector<HTMLSelectElement>('[name="other"]')!.focus();
                  }
                  if (data.get("way") === "blocks") props.onLink(id, other);
                  else props.onLink(other, id);
                  event.currentTarget.reset();
                }}
              >
                <select name="way" aria-label="Link type">
                  <option value="blocked">Is blocked by</option>
                  <option value="blocks">Blocks</option>
                </select>
                <select name="other" aria-label="Task to link" defaultValue="" {...invalidProps("link")} onChange={() => setInvalid(null)}>
                  <option value="">Choose a task</option>
                  {others.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
                <button type="submit">Link</button>
                {fieldError("link", "Choose a task to link")}
              </form>
            </section>

            <section aria-label="Activity">
              <h3>Activity</h3>
              <div className="segmented" role="group" aria-label="Show activity">
                {(["comments", "history"] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>
                    {value === "comments" ? "Comments" : "History"}
                  </button>
                ))}
              </div>
              {tab === "comments" ? (
                <>
                  <form
                    className="comment-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const text = details.commentDraft?.trim();
                      if (!text) {
                        setInvalid({ task: id, field: "comment" });
                        return e.currentTarget.querySelector("textarea")!.focus();
                      }
                      onUpdate(id, (c) => ({
                        ...c,
                        commentDraft: "",
                        comments: [{ id: newId(), text, at: new Date().toISOString() }, ...(c.comments ?? [])],
                      }));
                      notify({ kind: "quiet", title: "Comment added" });
                    }}
                  >
                    <textarea
                      aria-label="Add a comment"
                      placeholder="Add a comment…"
                      rows={2}
                      value={details.commentDraft ?? ""}
                      {...invalidProps("comment")}
                      onChange={(e) => {
                        setInvalid(null);
                        set({ commentDraft: e.target.value });
                      }}
                    />
                    {fieldError("comment", "Write a comment first")}
                    <button type="submit">Add comment</button>
                  </form>
                  <ul className="entries">
                    {details.comments?.map((entry) => (
                      <li key={entry.id}>
                        <time dateTime={entry.at}>{formatTime(entry.at)}</time>
                        <p>{entry.text}</p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <ul className="entries">
                  {details.history?.map((entry) => (
                    <li key={entry.id}>
                      <time dateTime={entry.at}>{formatTime(entry.at)}</time>
                      <p>{entry.text}</p>
                    </li>
                  )) ?? <li>No changes yet.</li>}
                </ul>
              )}
            </section>
          </div>

          <aside className="dialog-side" aria-label="Status and details">
            <div className="status-row">
              <p role="status">
                <Lozenge status={state} />
              </p>
              <select
                aria-label="Change status"
                value={state === "blocked" ? "todo" : state}
                disabled={state === "blocked"}
                onChange={(e) => onStage(id, e.target.value as Stage)}
              >
                {(["todo", "progress", "done"] as const).map((value) => (
                  <option key={value} value={value}>{STATUS_LABEL[value]}</option>
                ))}
              </select>
            </div>

            <section className="panel" aria-labelledby="details-title">
              <h3 id="details-title">Details</h3>
              <label>
                <span>Type</span>
                <select aria-label="Type" value={details.type ?? "task"} onChange={(e) => set({ type: e.target.value as WorkType })}>
                  {Object.entries(TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <GroupField
                value={group}
                options={graph.groups.map((g) => g.label)}
                onSave={(name) => props.onGroup(id, name)}
              />
              {props.sprints.length > 0 && (
                <label>
                  <span>Sprint</span>
                  <select aria-label="Sprint" value={details.sprint ?? ""} onChange={(e) => set({ sprint: e.target.value || undefined })}>
                    <option value="">Backlog</option>
                    {props.sprints
                      .filter((s) => s.state !== "done" || s.id === details.sprint)
                      .map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                  </select>
                </label>
              )}
              {field("assignee", "Assignee", { placeholder: "Unassigned" })}
              {field("reporter", "Reporter", { placeholder: "None" })}
              <label>
                <span>Priority</span>
                <select aria-label="Priority" value={details.priority ?? ""} onChange={(e) => set({ priority: (e.target.value || undefined) as Priority | undefined })}>
                  <option value="">None</option>
                  {Object.entries(PRIORITY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              {field("labels", "Labels", { placeholder: "None" })}
              {field("points", "Story points", { type: "number", min: 0, inputMode: "numeric", placeholder: "None" })}
              {field("start", "Start date", { type: "date" })}
              {field("due", "Due date", { type: "date" })}
            </section>
          </aside>
        </div>
      </div>
      <Toaster toasts={props.toasts} onDismiss={props.onDismiss} />
    </dialog>
  );
}

/** Saved on Enter or on leaving the field, so a half-typed name never becomes a group. */
function GroupField({ value, options, onSave }: { value: string; options: string[]; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState(value);
  // Follow changes made elsewhere (Undo, the text panel) without remounting, which would drop focus.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
  }
  const pending = useRef({ draft, save: onSave });
  useEffect(() => {
    pending.current = { draft, save: onSave };
  });
  const save = () => {
    if (pending.current.draft.trim() !== value) pending.current.save(pending.current.draft.trim());
  };
  // Closing the task mid-edit keeps what was typed.
  const flush = useRef(save);
  useEffect(() => {
    flush.current = save;
  });
  useEffect(() => () => flush.current(), []);

  return (
    <label>
      <span>Group</span>
      <input
        name="group"
        list="group-names"
        autoComplete="off"
        placeholder="None, e.g. Backend"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && save()}
      />
      <datalist id="group-names">
        {options.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </label>
  );
}

/** Read view until selected. Enter saves a single line; Escape cancels. */
function InlineEdit({ label, value, onSave, multiline, hideLabel }: {
  label: string;
  value: string;
  onSave: (next: string) => void;
  multiline?: boolean;
  hideLabel?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const read = useRef<HTMLButtonElement>(null);
  const pending = useRef<{ draft: string | null; save: typeof onSave }>({ draft: null, save: onSave });

  useEffect(() => {
    pending.current = { draft, save: onSave };
  });
  // Closing the task mid-edit keeps what was typed.
  useEffect(
    () => () => {
      const { draft, save } = pending.current;
      if (draft !== null) save(draft);
    },
    [],
  );

  const leave = (save: boolean) => {
    if (save && draft !== null) onSave(draft);
    pending.current.draft = null;
    setDraft(null);
    requestAnimationFrame(() => read.current?.focus());
  };
  const props = {
    "aria-label": label,
    autoFocus: true,
    value: draft ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault(); // Cancel the edit, not the dialog.
        leave(false);
      } else if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        leave(true);
      }
    },
  };

  return (
    <div>
      {!hideLabel && <h3>{label}</h3>}
      {draft === null ? (
        <button ref={read} type="button" className={`inline-read${hideLabel ? " inline-title" : ""}`} onClick={() => setDraft(value)}>
          <span className="sr-only">Edit {label.toLowerCase()}: </span>
          {value || <span className="subtle">Add a {label.toLowerCase()}…</span>}
        </button>
      ) : (
        <div className="inline-edit">
          {multiline ? <textarea rows={5} {...props} /> : <input {...props} />}
          <div className="inline-actions">
            <button type="button" className="button-primary" onClick={() => leave(true)}>
              <Icon icon={Tick02Icon} /> Save
            </button>
            <button type="button" className="button-subtle" onClick={() => leave(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Subtasks({ items, onChange, notify }: {
  items: Subtask[];
  onChange: (change: (items: Subtask[]) => Subtask[]) => void;
  notify: Notify;
}) {
  const [text, setText] = useState("");
  const [empty, setEmpty] = useState(false);
  const done = items.filter((s) => s.done).length;

  return (
    <section aria-labelledby="subtasks-title">
      <h3 id="subtasks-title">Subtasks</h3>
      {items.length > 0 && (
        <div className="progress">
          <div className="meter" role="progressbar" aria-label="Subtasks done" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done}>
            <div style={{ transform: `scaleX(${done / items.length})` }} />
          </div>
          <span>{Math.round((done / items.length) * 100)}%</span>
        </div>
      )}
      <ul className="rows">
        {items.map((item, index) => (
          <li key={item.id} className="subtask">
            <label>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => onChange((all) => all.map((s) => (s.id === item.id ? { ...s, done: !s.done } : s)))}
              />
              <span>{item.text}</span>
            </label>
            <button
              type="button"
              className="button-subtle button-icon"
              aria-label={`Remove subtask ${item.text}`}
              onClick={() => {
                onChange((all) => all.filter((s) => s.id !== item.id));
                notify({
                  kind: "success",
                  title: `Removed “${item.text}”`,
                  action: { label: "Undo", run: () => onChange((all) => all.toSpliced(index, 0, item)) },
                });
              }}
            >
              <Icon icon={Delete02Icon} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) {
            setEmpty(true);
            return e.currentTarget.querySelector("input")!.focus();
          }
          onChange((all) => [...all, { id: newId(), text: text.trim(), done: false }]);
          setText("");
        }}
      >
        <input
          aria-label="New subtask"
          aria-invalid={empty || undefined}
          aria-describedby={empty ? "subtask-error" : undefined}
          placeholder="What needs to be done?"
          value={text}
          onChange={(e) => {
            setEmpty(false);
            setText(e.target.value);
          }}
        />
        <button type="submit">Add subtask</button>
        {empty && <p id="subtask-error" className="field-error">Name the subtask first</p>}
      </form>
    </section>
  );
}
