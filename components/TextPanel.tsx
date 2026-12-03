"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "./Icon";

/** The same breakpoint as the stacked layout in globals.css. */
const NARROW = "(max-width: 700px), (max-height: 500px)";

const subscribe = (onChange: () => void) => {
  const query = matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export const useNarrow = () => useSyncExternalStore(subscribe, () => matchMedia(NARROW).matches, () => false);

type Props = {
  narrow: boolean;
  open: boolean;
  onClose: () => void;
  /** Controls that sit at the end of the heading. */
  heading: ReactNode;
  children: ReactNode;
};

/** A side panel on wide screens; a full-screen modal drawer on narrow ones. */
export function TextPanel({ narrow, open, onClose, heading, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      delete element.dataset.instant;
      element.showModal();
      // Not the first control: that would open its tooltip. Not the text: that would raise the keyboard.
      close.current?.focus();
    } else if (!open && element.open) element.close();
  }, [narrow, open]);

  if (!narrow)
    return (
      <div id="editor" className="editor" hidden={!open}>
        <div className="heading">{heading}</div>
        {children}
      </div>
    );

  return (
    <dialog
      ref={dialog}
      id="editor"
      className="editor drawer"
      aria-labelledby="source-label"
      // Escape is a keyboard action, so it closes without the slide.
      onCancel={(event) => {
        event.currentTarget.dataset.instant = "";
      }}
      onClose={onClose}
    >
      <div className="heading">
        {heading}
        <button ref={close} type="button" className="button-subtle button-icon" aria-label="Close text panel" title="Close" onClick={onClose}>
          <Icon icon={Cancel01Icon} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
