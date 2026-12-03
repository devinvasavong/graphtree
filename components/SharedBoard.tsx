"use client";

import dynamic from "next/dynamic";

// Reads the address and measures the DOM, so it is browser-only.
const SharedView = dynamic(() => import("./SharedView"), {
  ssr: false,
  loading: () => <p className="loading">Loading the project…</p>,
});

export function SharedBoard() {
  return <SharedView />;
}
