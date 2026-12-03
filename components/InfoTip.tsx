"use client";

import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon";

const OPEN_DELAY = 150;
/** Long enough to move the pointer from the button onto the tooltip. */
const CLOSE_DELAY = 120;

/** An info button whose tooltip shows on hover, focus or tap, and closes with Escape. */
export function InfoTip({ label, children }: { label: string; children: React.ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);

  const show = (next: boolean, delay = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // The popover top layer keeps it above dialogs and unclipped by scrolling parents.
  useEffect(() => {
    const element = tip.current!;
    if (!open) {
      if (element.matches(":popover-open")) element.hidePopover();
      return;
    }
    element.showPopover();
    const from = button.current!.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = Math.max(8, Math.min(innerWidth - width - 8, from.left + from.width / 2 - width / 2));
    const below = from.bottom + 8 + height <= innerHeight - 8;
    element.style.left = `${left}px`;
    element.style.top = `${below ? from.bottom + 8 : from.top - height - 8}px`;
    element.style.transformOrigin = `${from.left + from.width / 2 - left}px ${below ? "top" : "bottom"}`;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault(); // Close the tooltip only, not a dialog around it.
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="button-subtle button-icon info"
        aria-label={label}
        aria-describedby={id}
        onPointerEnter={(e) => e.pointerType !== "touch" && show(true, OPEN_DELAY)}
        onPointerLeave={(e) => e.pointerType !== "touch" && show(false, CLOSE_DELAY)}
        onFocus={(e) => e.target.matches(":focus-visible") && show(true)}
        onBlur={() => show(false)}
        onClick={() => show(true)}
      >
        <Icon icon={InformationCircleIcon} />
      </button>
      <div
        ref={tip}
        id={id}
        role="tooltip"
        popover="manual"
        className="tooltip"
        onPointerEnter={() => show(true)}
        onPointerLeave={() => show(false, CLOSE_DELAY)}
      >
        {children}
      </div>
    </>
  );
}
