"use client";

import { type UseQueryResult } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { type ReactNode } from "react";

import { cx } from "@/lib/cx";
import { change, type Dashboard } from "@/lib/reports";

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("min-w-0 rounded-panel border border-line bg-surface p-5", className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-ink">{title}</h2>
          {description && <p className="text-sm text-ink-muted">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/* Stat tiles ------------------------------------------------------------------------------ */

export function Delta({ current, previous, against }: { current: string | number; previous: string | number; against: string }) {
  const t = useTranslations("Reports");
  const pct = change(current, previous);
  if (pct === null) return null; // one note under the strip explains missing comparisons
  const Icon = pct > 0 ? ArrowUpRight : pct < 0 ? ArrowDownRight : Minus;
  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
      <Icon className={cx("size-3.5", pct > 0 ? "text-success" : pct < 0 ? "text-danger" : "text-ink-subtle")} aria-hidden />
      <span>
        {pct > 0 ? t("deltaUp", { pct: Math.abs(pct), against }) : pct < 0 ? t("deltaDown", { pct: Math.abs(pct), against }) : t("deltaSame", { against })}
      </span>
    </p>
  );
}

/** A figure in a strip: no box of its own; the strip draws the dividers. */
export function Tile({
  label,
  value,
  children,
  href,
  tone = "ink",
}: {
  label: string;
  value: string;
  children?: ReactNode;
  href?: string;
  tone?: "ink" | "attention";
}) {
  const body = (
    <>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className={cx("figure mt-1 text-2xl", tone === "attention" ? "text-attention-ink" : "text-ink")}>{value}</p>
      {children}
    </>
  );
  const className = "block min-w-0 px-4 py-3";
  return href ? (
    <Link href={href} className={cx(className, "transition-colors hover:bg-surface")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function Strip({ children, columns }: { children: ReactNode; columns: string }) {
  return (
    <div
      className={cx(
        "grid grid-cols-2 border-y border-line [&>*]:border-line max-sm:[&>*:nth-child(even)]:border-l max-sm:[&>*:nth-child(n+3)]:border-t sm:[&>*+*]:border-l",
        columns,
      )}
    >
      {children}
    </div>
  );
}

/* Sales chart ------------------------------------------------------------------------------ */

export type ReportQuery = UseQueryResult<Dashboard>;
