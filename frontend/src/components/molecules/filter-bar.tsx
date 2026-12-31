import { Search } from "lucide-react";
import type { ReactNode, SelectHTMLAttributes } from "react";

import { cx } from "@/lib/cx";

/**
 * The row above a list: search, dropdowns and chips, in one wrapping line with the same spacing and
 * control look on every list page. Put the view tabs, if any, first.
 */
export function FilterBar({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("mb-4 flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

const CONTROL =
  "h-10 rounded-control border border-line-strong bg-surface text-sm text-ink focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none";

/** A search box that grows to fill the row. `label` is read by screen readers. */
export function SearchBox({
  label,
  value,
  onChange,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cx("relative min-w-48 flex-1", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={cx(CONTROL, "w-full pr-3 pl-9 placeholder:text-ink-subtle")}
      />
    </div>
  );
}

/** A compact dropdown for a filter. `label` is read by screen readers. */
export function FilterSelect({ label, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <select aria-label={label} className={cx(CONTROL, "px-3", className)} {...props}>
      {children}
    </select>
  );
}
