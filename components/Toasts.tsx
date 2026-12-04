"use client";

import { Alert02Icon, Cancel01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { newId } from "@/lib/details";
import { Icon } from "./Icon";

export type Toast = {
  id: string;
  /** "quiet" is only read out by screen readers, for changes that are already visible. */
  kind: "success" | "error" | "quiet";
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
  /** A new toast replaces one of the same group, so repeating an action doesn't stack them. */
  group?: string;
  leaving?: boolean;
};
export type Notify = (toast: Omit<Toast, "id" | "leaving">) => void;

const LIFETIME = 5000;
/** Longer when there is more to do than read: an Undo to press, or an error to take in. */
const LONG_LIFETIME = 10000;
const EXIT = 160;
/** Time left per toast. Kept outside the component, which remounts when the toasts move into or out of a dialog. */
const remaining = new Map<string, number>();

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: string) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => {
      remaining.delete(id);
      setToasts((all) => all.filter((t) => t.id !== id));
    }, EXIT);
  }, []);
  const notify = useCallback<Notify>((toast) => {
    const next = { ...toast, id: newId() };
    setToasts((all) => {
      // Only the latest quiet message matters, and it never pushes a visible one out.
      if (next.kind === "quiet") return [...all.filter((t) => t.kind !== "quiet"), next];
      // Keep the stack short, and don't repeat a message that is already showing.
      const kept = all.filter((t) => t.kind !== "quiet" && t.title !== next.title && !(next.group && t.group === next.group));
      return [...kept.slice(-2), next];
    });
  }, []);
  return { toasts, notify, dismiss };
}

/**
 * Rendered by the page, or by the open task dialog (anything outside a modal is inert).
 * Toasts leave on their own, pausing while pointed at or focused. An error that offers a way out,
 * such as a failed save, stays until dismissed.
 */
export function Toaster({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  // When one leaves or arrives, the others glide to their new place instead of jumping.
  const list = useRef<HTMLUListElement>(null);
  const tops = useRef(new Map<Element, number>());
  useLayoutEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<Element, number>();
    for (const item of list.current!.children as HTMLCollectionOf<HTMLElement>) {
      // offsetTop ignores transforms; the list hangs from the bottom, so measure up from there.
      const top = item.offsetTop - list.current!.offsetHeight;
      const before = tops.current.get(item);
      if (!still && before !== undefined && before !== top)
        item.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], {
          duration: 200,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        });
      next.set(item, top);
    }
    tops.current = next;
  }, [toasts]);

  const quiet = toasts.find((t) => t.kind === "quiet");

  return (
    <div className="toaster" role="region" aria-label="Notifications">
      <div role="status">
      <ul ref={list}>
        {toasts.filter((t) => t.kind !== "quiet").map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ul>
      {/* Keyed, so the same message twice is announced twice. */}
      {quiet && (
        <p key={quiet.id} className="sr-only">
          {quiet.title}. {quiet.detail}
        </p>
      )}
      </div>
    </div>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [held, setHeld] = useState(false);
  const lifetime = toast.action || toast.kind === "error" ? LONG_LIFETIME : LIFETIME;
  // How far the time-left bar had run when this copy of the toast appeared.
  const [elapsed] = useState(() => lifetime - (remaining.get(toast.id) ?? lifetime));
  const timed = toast.kind === "success" || !toast.action;

  useEffect(() => {
    if (!timed || held) return;
    const started = Date.now();
    const left = remaining.get(toast.id) ?? lifetime;
    const timer = setTimeout(() => onDismiss(toast.id), left);
    return () => {
      clearTimeout(timer);
      remaining.set(toast.id, left - (Date.now() - started));
    };
  }, [timed, held, lifetime, toast.id, onDismiss]);

  return (
    <li
      className={`toast toast-${toast.kind}${held ? " toast-held" : ""}${toast.leaving ? " toast-leaving" : ""}`}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <Icon icon={toast.kind === "success" ? CheckmarkCircle02Icon : Alert02Icon} size={20} />
      <div className="toast-body">
        <p className="toast-title">
          <span className="sr-only">{toast.kind === "success" ? "Success: " : "Error: "}</span>
          {toast.title}
        </p>
        {toast.detail && <p>{toast.detail}</p>}
        {toast.action && (
          <button
            type="button"
            className="button-link"
            onClick={() => {
              toast.action!.run();
              onDismiss(toast.id);
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button type="button" className="button-subtle button-icon" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)}>
        <Icon icon={Cancel01Icon} />
      </button>
      {timed && <span className="toast-timer" aria-hidden="true" style={{ animationDuration: `${lifetime}ms`, animationDelay: `-${elapsed}ms` }} />}
    </li>
  );
}
