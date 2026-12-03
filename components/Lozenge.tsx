"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon, CircleIcon, Loading03Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { STATUS_LABEL, type Status } from "@/lib/status";
import { Icon } from "./Icon";

const ICONS = { todo: CircleIcon, progress: Loading03Icon, done: CheckmarkCircle02Icon, blocked: AlertCircleIcon };

export function Lozenge({ status }: { status: Status }) {
  // The icon eases in when the status changes, never just because a view was opened.
  const [seen, setSeen] = useState({ status, changed: false });
  if (seen.status !== status) setSeen({ status, changed: true });

  return (
    <span className={`lozenge lozenge-${status}`}>
      <span key={status} className={seen.changed ? "lozenge-icon lozenge-icon-new" : "lozenge-icon"}>
        <Icon icon={ICONS[status]} size={14} />
      </span>
      {STATUS_LABEL[status]}
    </span>
  );
}
