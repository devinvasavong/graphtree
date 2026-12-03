"use client";

import { Alert02Icon, Cancel01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useRef, useState } from "react";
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

const LIFETIME = 6000;
const EXIT = 150;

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
 * Errors and toasts with an action stay until dismissed.
 */
export function Toaster({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  return (
    <div className="toaster" role="region" aria-label="Notifications">
      <div role="status">
      <ul>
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
  const left = useRef(LIFETIME);
  const timed = toast.kind === "success" && !toast.action;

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
      className={`toast toast-${toast.kind}${toast.leaving ? " toast-leaving" : ""}`}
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
    </li>
  );
}
