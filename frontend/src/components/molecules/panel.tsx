import type { ReactNode } from "react";

import { Breadcrumbs, type Crumb } from "@/components/molecules/breadcrumbs";
import { cx } from "@/lib/cx";

export function Panel({ title, description, actions, children, className }: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("rounded-panel border border-line bg-surface", className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            {title && <h2 className="text-lg font-semibold text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

/**
 * The top of every page: breadcrumbs, title with an optional status, a line of detail, then the buttons.
 * Lists pass `actions` (a button at the right). Detail pages pass `primary` (the one main button), `actions`
 * (other buttons) and `menu` (the quiet More menu); on a phone the main button takes the whole first row.
 */
export function PageHeader({ title, titleClassName, description, status, leading, breadcrumbs, primary, actions, menu }: {
  title: string;
  titleClassName?: string;
  description?: ReactNode;
  status?: ReactNode;
  leading?: ReactNode;
  breadcrumbs?: Crumb[];
  primary?: ReactNode;
  actions?: ReactNode;
  menu?: ReactNode;
}) {
  const hasButtons = Boolean(primary || actions || menu);
  return (
    <header className="mb-6">
      {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          {leading}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className={cx("font-display text-2xl font-semibold text-ink sm:text-title", titleClassName)}>{title}</h1>
              {status}
            </div>
            {description && <div className="mt-1 text-ink-muted">{description}</div>}
          </div>
        </div>
        {hasButtons && (
          <div className={cx("flex items-center gap-2", primary ? "w-full flex-wrap sm:w-auto sm:flex-nowrap" : "shrink-0")}>
            {actions}
            {menu}
            {primary && <div className="max-sm:order-first max-sm:w-full max-sm:[&>*]:w-full">{primary}</div>}
          </div>
        )}
      </div>
    </header>
  );
}
