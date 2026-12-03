"use client";

import { useId, useRef, type ReactNode } from "react";

type Props = {
  /** Accessible name of the button and the panel. */
  label: string;
  className?: string;
  trigger: ReactNode;
  children: ReactNode;
};

/** A button that opens a small panel under it. The browser handles Escape, outside taps and focus order. */
export function Popover({ label, className = "button-subtle button-icon", trigger, children }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" className={className} popoverTarget={id} aria-label={label} title={label}>
        {trigger}
      </button>
      <div
        id={id}
        popover="auto"
        role="group"
        aria-label={label}
        className="popover-panel"
        onBeforeToggle={(event) => {
          if (event.newState !== "open") return;
          const box = button.current!.getBoundingClientRect();
          const panel = event.currentTarget;
          panel.style.top = `${box.bottom + 8}px`;
          // Lined up with the button's right edge, but never past either side of the screen.
          const screen = document.documentElement.clientWidth;
          const width = Math.min(260, screen - 16);
          panel.style.right = `${Math.max(8, Math.min(screen - box.right, screen - width - 8))}px`;
        }}
      >
        {children}
      </div>
    </>
  );
}
