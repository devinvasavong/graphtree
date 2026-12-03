"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

export type MenuItem = { label: string; run: () => void; danger?: boolean };

/** Context menu at a viewport point, following the ARIA menu keyboard pattern. */
export function Menu({ x, y, label, items, onClose }: { x: number; y: number; label: string; items: MenuItem[]; onClose: () => void }) {
  const menu = useRef<HTMLUListElement>(null);
  const opener = useRef<Element | null>(null);

  useLayoutEffect(() => {
    const element = menu.current!;
    opener.current = document.activeElement;
    element.style.left = `${Math.min(x, innerWidth - element.offsetWidth - 8)}px`;
    element.style.top = `${Math.min(y, innerHeight - element.offsetHeight - 8)}px`;
    element.querySelector("button")?.focus();
  }, [x, y]);

  useEffect(() => {
    const outside = (event: Event) => {
      if (!menu.current!.contains(event.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const restore = () => {
    onClose();
    (opener.current as HTMLElement | null)?.focus();
  };

  return (
    <ul
      ref={menu}
      className="menu"
      role="menu"
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(event) => {
        const buttons = [...menu.current!.querySelectorAll("button")];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
        if (to !== undefined) {
          event.preventDefault();
          buttons.at(to % buttons.length)!.focus();
        } else if (event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          restore();
        }
      }}
    >
      {items.map((item) => (
        <li key={item.label} role="none">
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={item.danger ? "menu-danger" : undefined}
            onClick={() => {
              restore();
              item.run();
            }}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
