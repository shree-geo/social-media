"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { cx } from "@/lib/cx";


export type PageInfo = { total: number; page: number; page_size: number };

const PAGE_SIZES = [10, 25, 50];

/** 1 … 4 5 [6] 7 8 … 20: always the first, last and the pages around the current one. */
function pageList(current: number, last: number): (number | "gap")[] {
  const wanted = new Set([1, last, current - 1, current, current + 1].filter((n) => n >= 1 && n <= last));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

export function Pager({ data, onPage, onSize }: { data: PageInfo; onPage: (n: number) => void; onSize: (n: number) => void }) {
  const t = useTranslations("States");
  const last = Math.max(1, Math.ceil(data.total / data.page_size));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
  const to = Math.min(data.total, data.page * data.page_size);
  return (
    <nav
      aria-label={t("pages")}
      className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted sm:flex-row"
    >
      <p className="tabular">
        {t("showing", { from, to, total: data.total })}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <label className="flex items-center gap-2">
          {t("rows")}
          <select
            value={data.page_size}
            onChange={(e) => onSize(Number(e.target.value))}
            className="rounded-control border border-line-strong bg-surface px-2 py-1 text-ink"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            onClick={() => onPage(data.page - 1)}
            disabled={data.page <= 1}
            aria-label={t("prevPage")}
          />
          {pageList(data.page, last).map((n, i) =>
            n === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-ink-subtle" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === data.page ? "page" : undefined}
                className={cx(
                  "tabular min-h-9 min-w-9 rounded-control px-2 font-medium",
                  n === data.page ? "bg-primary text-on-primary" : "text-ink-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {n}
              </button>
            ),
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            onClick={() => onPage(data.page + 1)}
            disabled={data.page >= last}
            aria-label={t("nextPage")}
          />
        </div>
      </div>
    </nav>
  );
}
