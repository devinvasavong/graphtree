import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

/** Every icon is decorative: the control or text beside it carries the meaning. */
export function Icon({ icon, size = 16 }: { icon: IconSvgElement; size?: number }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className="icon" aria-hidden="true" />;
}
