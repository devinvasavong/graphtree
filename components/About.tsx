"use client";

import { Coffee01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef } from "react";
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
      <Icon icon={Coffee01Icon} /> Buy me a coffee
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
      <div className="about">
        <h2 id="about-title">Graph Tree</h2>
        <p className="subtle">Version {version}</p>
        <p>Made by Devin Vasavong. Free and open source under the MIT license.</p>
        <h3>Built with</h3>
        <ul>
          {CREDITS.map(([name, url]) => (
            <li key={name}>
              <a href={url} {...external}>{name}</a>
            </li>
          ))}
        </ul>
        <p className="subtle">Interface patterns inspired by Atlassian’s design system. Not affiliated with Atlassian.</p>
        <div className="inline-actions">
          <button type="button" className="button-subtle" onClick={() => dialog.current!.close()}>Close</button>
          <CoffeeLink />
        </div>
      </div>
    </dialog>
  );
}
