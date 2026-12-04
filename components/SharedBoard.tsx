"use client";

import dynamic from "next/dynamic";
import { WEB } from "@/lib/mode";

// Reads the address and measures the DOM, so it is browser-only.
const SharedView = dynamic(() => import("./SharedView"), {
  ssr: false,
  loading: () => <p className="loading">Loading the project…</p>,
});

export function SharedBoard() {
  // The website has no server to read a shared project from.
  if (WEB) return <p className="loading">Share links aren’t part of the free version.</p>;
  return <SharedView />;
}
