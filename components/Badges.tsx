/** Compact work-item facts shown on cards: type, priority, due date, subtasks, assignee. */
import {
  ArrowDown01Icon,
  ArrowDownDoubleIcon,
  ArrowUp01Icon,
  ArrowUpDoubleIcon,
  Bookmark02Icon,
  Bug01Icon,
  Calendar03Icon,
  CheckListIcon,
  EqualSignIcon,
  Task01Icon,
  ZapIcon,
} from "@hugeicons/core-free-icons";
import { formatDay, initials, PRIORITY_LABEL, TYPE_LABEL, type Details, type Priority, type WorkType } from "@/lib/details";
import { Icon } from "./Icon";

const TYPES = { task: Task01Icon, story: Bookmark02Icon, bug: Bug01Icon, epic: ZapIcon };
const PRIORITIES = {
  highest: ArrowUpDoubleIcon,
  high: ArrowUp01Icon,
  medium: EqualSignIcon,
  low: ArrowDown01Icon,
  lowest: ArrowDownDoubleIcon,
};

export function TypeIcon({ type = "task" }: { type?: WorkType }) {
  return (
    <span className={`type type-${type}`} title={TYPE_LABEL[type]}>
      <Icon icon={TYPES[type]} />
      <span className="sr-only">{TYPE_LABEL[type]}</span>
    </span>
  );
}

export function PriorityIcon({ priority }: { priority: Priority }) {
  const label = `${PRIORITY_LABEL[priority]} priority`;
  return (
    <span className={`priority priority-${priority}`} title={label}>
      <Icon icon={PRIORITIES[priority]} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar" title={name}>
      <span aria-hidden="true">{initials(name)}</span>
      <span className="sr-only">Assigned to {name}</span>
    </span>
  );
}

export function Badges({ id, details }: { id: string; details: Details }) {
  const subtasks = details.subtasks ?? [];
  return (
    <div className="badges">
      <TypeIcon type={details.type} />
      <code className="key">{id}</code>
      {details.priority && <PriorityIcon priority={details.priority} />}
      {details.points && (
        <span className="points" title="Story points">
          <span className="sr-only">Story points </span>
          {details.points}
        </span>
      )}
      {details.due && (
        <span className="badge" title="Due date">
          <Icon icon={Calendar03Icon} size={14} />
          <span className="sr-only">Due </span>
          {formatDay(details.due)}
        </span>
      )}
      {subtasks.length > 0 && (
        <span className="badge" title="Subtasks done">
          <Icon icon={CheckListIcon} size={14} />
          <span className="sr-only">Subtasks done </span>
          {subtasks.filter((s) => s.done).length}/{subtasks.length}
        </span>
      )}
      {details.assignee?.trim() && <Avatar name={details.assignee.trim()} />}
    </div>
  );
}
