"use client";

import { Coffee01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef } from "react";
import { WEB } from "@/lib/mode";
import { Icon } from "./Icon";

export const COFFEE_URL = "https://buymeacoffee.com/cdvasavong";

const CREDITS = [
  ["Next.js", "https://nextjs.org"],
  ["React", "https://react.dev"],
  ["dagre", "https://github.com/dagrejs/dagre"],
  ["Hugeicons", "https://hugeicons.com"],
  ["Questrial, modified as Ringstem Text", "https://github.com/googlefonts/questrial"],
];

const external = { target: "_blank", rel: "noopener noreferrer" };

export function CoffeeLink() {
  return (
    <a className="coffee" href={COFFEE_URL} {...external}>
      <Icon icon={Coffee01Icon} /> <span className="coffee-label">Buy me a coffee</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function AboutDialog({ version, onClose }: { version: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="dialog dialog-small" aria-labelledby="about-title" onClose={onClose}>
      <div className="modal-body">
        <div>
          <h2 id="about-title">Graph Tree</h2>
          <p className="subtle">Version {version}</p>
        </div>
        <p>Made by Devin Vasavong. Source-available under the PolyForm Shield license.</p>
        {WEB && <p>Your project is saved only in this browser. Clearing site data deletes it, so export a copy now and then.</p>}
        <div>
          <h3>Built with</h3>
          <ul className="credits">
            {CREDITS.map(([name, url]) => (
              <li key={name}>
                <a href={url} {...external}>{name}</a>
              </li>
            ))}
          </ul>
        </div>
        <p className="subtle">Interface patterns inspired by Atlassian’s design system. Not affiliated with Atlassian.</p>
      </div>
      <div className="modal-footer">
        <CoffeeLink />
        <button type="button" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}
