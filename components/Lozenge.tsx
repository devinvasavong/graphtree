import { AlertCircleIcon, CheckmarkCircle02Icon, CircleIcon, Loading03Icon } from "@hugeicons/core-free-icons";
import { STATUS_LABEL, type Status } from "@/lib/status";
import { Icon } from "./Icon";

const ICONS = { todo: CircleIcon, progress: Loading03Icon, done: CheckmarkCircle02Icon, blocked: AlertCircleIcon };

export function Lozenge({ status }: { status: Status }) {
  return (
    <span className={`lozenge lozenge-${status}`}>
      {/* Keyed so the icon eases in each time the status changes. */}
      <span key={status} className="lozenge-icon">
        <Icon icon={ICONS[status]} size={14} />
      </span>
      {STATUS_LABEL[status]}
    </span>
  );
}
