import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** One sidebar entry, shared by the business app and the admin console: icon, label, optional badge,
 * and the marker bar on the current page. `markerClass` lets a layout hide the bar where the menu is
 * a horizontal strip (the admin console on small screens). */
export function SidebarLink({
  href,
  icon: Icon,
  active,
  badge,
  markerClass = "block",
  children,
}: {
  href: string;
  icon: LucideIcon;
  active: boolean;
  badge?: ReactNode;
  markerClass?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex items-center gap-2.5 rounded-control px-3 py-1 text-sm transition-colors",
        active ? "bg-nav-active font-semibold text-nav-ink" : "text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink",
      )}
    >
      {active && <span className={cx("absolute inset-y-1 -left-2 w-1 rounded-r-full bg-nav-marker", markerClass)} aria-hidden />}
      <Icon className="size-4.5 shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
      {badge}
    </Link>
  );
}
