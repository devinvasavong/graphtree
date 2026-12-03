"use client";

import { Alert02Icon, Cancel01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { newId } from "@/lib/details";
import { Icon } from "./Icon";

export type Toast = {
  id: string;
  kind: "success" | "error";
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
  leaving?: boolean;
};
export type Notify = (toast: Omit<Toast, "id" | "leaving">) => void;

const LIFETIME = 5000;
/** Longer when there is more to do than read: an Undo to press, or an error to take in. */
const LONG_LIFETIME = 10000;
const EXIT = 160;

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: string) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), EXIT);
  }, []);
  const notify = useCallback<Notify>((toast) => {
    // Keep the stack short, and don't repeat a message that is already showing.
    setToasts((all) => [...all.filter((t) => t.title !== toast.title).slice(-2), { ...toast, id: newId() }]);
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

  return (
    <div className="toaster" role="region" aria-label="Notifications">
      <div role="status">
      <ul ref={list}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ul>
      </div>
    </div>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [held, setHeld] = useState(false);
  const lifetime = toast.action || toast.kind === "error" ? LONG_LIFETIME : LIFETIME;
  const left = useRef(lifetime);
  const timed = toast.kind === "success" || !toast.action;

  useEffect(() => {
    if (!timed || held) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [timed, held, toast.id, onDismiss]);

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
      {timed && <span className="toast-timer" aria-hidden="true" style={{ animationDuration: `${lifetime}ms` }} />}
    </li>
  );
}
