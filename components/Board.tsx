"use client";

import dynamic from "next/dynamic";

// The board measures the DOM, so it is browser-only.
const Loader = dynamic(() => import("./Loader"), {
  ssr: false,
  loading: () => <p className="loading">Loading your board…</p>,
});

export function Board({ version }: { version: string }) {
  return <Loader version={version} />;
}
