import { ArrowLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { cx } from "@/lib/cx";

export type Crumb = { label: string; href?: string };

/**
 * Where you are, with a way back. The last item is the current page (no link). From `sm` up the
 * whole trail shows ("Orders / ORD-2026-000004"); on a phone only the parent shows, as a back link.
 *
 *   <Breadcrumbs items={[{ label: "Orders", href: "/orders" }, { label: order.order_number }]} />
 */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  const t = useTranslations("States");
  const parent = [...items].reverse().find((c) => c.href);
  const link = "rounded-control text-ink-muted hover:text-ink hover:underline";
  return (
    <nav aria-label={t("breadcrumb")} className={cx("mb-4 text-sm", className)}>
      {parent && (
        <Link href={parent.href!} className={cx(link, "inline-flex items-center gap-1.5 sm:hidden")}>
          <ArrowLeft className="size-4" aria-hidden />
          {parent.label}
        </Link>
      )}
      <ol className="hidden flex-wrap items-center gap-1.5 sm:flex">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 text-ink-subtle" aria-hidden />}
            {c.href ? (
              <Link href={c.href} className={link}>
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
