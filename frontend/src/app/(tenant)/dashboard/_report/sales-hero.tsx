"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button, Chip } from "@/components/atoms/button";
import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { type Period, PERIODS } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

import type { ReportQuery } from "./report-parts";
import { SalesChart, SalesTable } from "./sales-chart";

export function PeriodPicker({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  const t = useTranslations("Dashboard");
  return (
    <div className="flex w-full min-w-0 gap-1.5 overflow-x-auto sm:w-auto" role="group" aria-label={t("periodGroup")}>
      {PERIODS.map((p) => (
        <Chip key={p.key} selected={period === p.key} onClick={() => onChange(p.key)} className="shrink-0">
          {t(`period_${p.key}`)}
        </Chip>
      ))}
    </div>
  );
}

/** The one big number: sales for the period, its change in rupees, and the chart. */
export function SalesHero({ report, period }: { report: ReportQuery; period: Period }) {
  const t = useTranslations("Reports");
  const fmt = useReportFormat();
  const [asTable, setAsTable] = useState(false);
  const data = report.data;
  if (!data) return <div className="h-72 animate-pulse rounded-panel border border-line bg-surface" aria-hidden />;
  const against = t(`against_${period}`);
  const empty = data.series.every((p) => Number(p.sales) === 0);
  const diff = Number(data.totals.sales) - Number(data.previous.sales);
  const big = Math.abs(Number(data.totals.sales)) >= 1_00_00_000;
  return (
    <section className={cx("flex min-w-0 flex-col rounded-panel border border-line bg-surface p-5 transition-opacity", report.isFetching && "opacity-60")}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm text-ink-muted">{t("salesTitle", { period })}</h2>
          <p className="figure mt-1 text-3xl text-ink">
            {big ? fmt.money(data.totals.sales, data.currency) : formatMoney(data.totals.sales, data.currency)}
          </p>
          <p className={cx("mt-1 text-sm font-medium", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-ink-subtle")}>
            {Number(data.previous.sales) === 0 && diff === 0
              ? t("noSalesBoth")
              : diff === 0
                ? t("sameAs", { against })
                : t(diff > 0 ? "salesUp" : "salesDown", { amount: formatMoney(Math.abs(diff), data.currency), against })}
          </p>
        </div>
        {!empty && (
          <Button variant="quiet" size="sm" icon={asTable ? BarChart3 : Table2} onClick={() => setAsTable((v) => !v)} className="shrink-0">
            {asTable ? t("viewChart") : t("viewTable")}
          </Button>
        )}
      </header>
      <div className="mt-4 flex-1">
        {empty ? (
          <p className="grid h-28 place-items-center rounded-control bg-sunken px-4 text-center text-sm text-ink-muted">
            {t("chartEmpty")}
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
