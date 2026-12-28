import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** One group of sidebar entries with its small heading, shared by the business app and the admin console
 * so the spacing and type are the same in both. `labelClassName` lets a layout hide the heading
 * (the admin console on small screens, where the menu is a horizontal strip). */
export function SidebarGroup({ label, className, labelClassName, children }: { label?: string; className?: string; labelClassName?: string; children: ReactNode }) {
  return (
    <div className={cx("flex flex-col gap-px", className)}>
      {label && <p className={cx("px-3 pt-2.5 pb-1 text-xs font-semibold text-nav-ink-muted", labelClassName)}>{label}</p>}
      {children}
    </div>
  );
}
