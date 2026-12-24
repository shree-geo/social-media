"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { cx } from "@/lib/cx";
import { compactMoney, type Period, PERIODS } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

import type { ReportQuery } from "./report-parts";
import { SalesChart, SalesTable } from "./sales-chart";

export function PeriodPicker({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex w-full min-w-0 gap-1 overflow-x-auto rounded-control bg-sunken p-1 sm:w-auto" role="tablist" aria-label="Period">
      {PERIODS.map((p) => (
        <button
          key={p.key}
          role="tab"
          aria-selected={period === p.key}
          onClick={() => onChange(p.key)}
          className={cx(
            "shrink-0 rounded-[6px] px-3 py-1.5 text-sm font-medium whitespace-nowrap",
            period === p.key ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** The one big number: sales for the period, its change in rupees, and the chart. */
export function SalesHero({ report, period }: { report: ReportQuery; period: Period }) {
  const [asTable, setAsTable] = useState(false);
  const data = report.data;
  const meta = PERIODS.find((p) => p.key === period)!;
  if (!data) return <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" aria-hidden />;
  const empty = data.series.every((p) => Number(p.sales) === 0);
  const diff = Number(data.totals.sales) - Number(data.previous.sales);
  const big = Math.abs(Number(data.totals.sales)) >= 1_00_00_000;
  return (
    <section className={cx("flex min-w-0 flex-col rounded-panel border border-line bg-surface p-5 transition-opacity", report.isFetching && "opacity-60")}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm text-ink-muted">Sales, {meta.label.toLowerCase()}</h2>
          <p className="figure mt-1 text-3xl text-ink">
            {big ? compactMoney(data.totals.sales, data.currency) : formatMoney(data.totals.sales, data.currency)}
          </p>
          <p className={cx("mt-1 text-sm font-medium", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-ink-subtle")}>
            {Number(data.previous.sales) === 0 && diff === 0
              ? "No sales yet in this or the previous period"
              : diff === 0
                ? `Same as the ${meta.previous}`
                : `${diff > 0 ? "Up" : "Down"} ${formatMoney(Math.abs(diff), data.currency)} on the ${meta.previous}`}
          </p>
        </div>
        {!empty && (
          <Button variant="quiet" size="sm" icon={asTable ? BarChart3 : Table2} onClick={() => setAsTable((v) => !v)} className="shrink-0">
            {asTable ? "Chart" : "Table"}
          </Button>
        )}
      </header>
      <div className="mt-4 flex-1">
        {empty ? (
          <p className="grid h-28 place-items-center rounded-control bg-sunken px-4 text-center text-sm text-ink-muted">
            The chart fills in as orders are confirmed.
          </p>
        ) : asTable ? (
          <SalesTable data={data} />
        ) : (
          <SalesChart data={data} height={170} />
        )}
      </div>
    </section>
  );
}
