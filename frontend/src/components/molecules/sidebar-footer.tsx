import { LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { initials } from "@/components/atoms/avatar";

/**
 * The bottom of a sidebar, the same in the business app and the admin console: one row of preferences
 * (theme, and language where there is one), then who is signed in with a log-out button.
 */
export function SidebarFooter({ prefs, name, role, accountHref, accountLabel, onLogout, logoutLabel }: {
  prefs: ReactNode;
  name: string;
  role: string;
  accountHref: string;
  accountLabel: string;
  onLogout: () => void;
  logoutLabel: string;
}) {
  return (
    <div className="mt-auto border-t border-nav-line px-3 py-2">
      <div className="mb-1 flex items-center justify-between gap-2">{prefs}</div>
      <div className="flex items-center gap-1">
        <Link href={accountHref} title={accountLabel} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-control p-1 hover:bg-nav-hover">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-nav-active text-xs font-semibold text-nav-ink" aria-hidden>
            {name ? initials(name) : ""}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-nav-ink">{name || "\u00a0"}</span>
            <span className="block truncate text-xs text-nav-ink-muted">{role || "\u00a0"}</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          aria-label={logoutLabel}
          title={logoutLabel}
          className="grid size-8 shrink-0 place-items-center rounded-control text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink"
        >
          <LogOut className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
