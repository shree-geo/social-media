"use client";

import { useTranslations } from "next-intl";

import { useLabels } from "@/hooks/use-labels";
import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { type Period } from "@/lib/reports";

import { BarList, Channels, ReplySpeed } from "./_report/breakdowns";
import { Funnel, LeadsSection } from "./_report/leads-section";
import { Pipeline } from "./_report/pipeline";
import { Delta, Panel, type ReportQuery, Strip, Tile } from "./_report/report-parts";

export function BusinessReport({ report, period }: { report: ReportQuery; period: Period }) {
  const t = useTranslations("Reports");
  const labels = useLabels();
  const fmt = useReportFormat();
  const data = report.data;
  const against = t(`against_${period}`);

  return (
    <div className="grid min-w-0 gap-6" aria-busy={report.isFetching}>
      {report.isError && (
        <p className="rounded-control bg-danger-soft px-4 py-3 text-sm text-danger">
          {t("loadFailed")}
        </p>
      )}
      {!data ? (
        <div className="h-24 animate-pulse rounded-panel bg-sunken" aria-hidden />
      ) : (
        <div className={cx("grid min-w-0 gap-8 transition-opacity", report.isFetching && "opacity-60")}>
          <div>
            <Strip columns="sm:grid-cols-4">
              <Tile label={t("moneyReceived")} value={fmt.money(data.totals.received, data.currency)} href="/payments">
                <Delta current={data.totals.received} previous={data.previous.received} against={against} />
              </Tile>
              <Tile
                label={t("toCollect")}
                value={fmt.money(data.snapshot.outstanding, data.currency)}
                href="/orders"
                tone={Number(data.snapshot.outstanding) > 0 ? "attention" : "ink"}
              >
                <p className="mt-1 text-xs text-ink-muted">
                  {data.snapshot.outstanding_orders === 0
                    ? t("nothingOwed")
                    : t("onOrders", { count: data.snapshot.outstanding_orders })}
                </p>
              </Tile>
              <Tile label={t("newOrders")} value={fmt.number(data.totals.new_orders)} href="/orders">
                <Delta current={data.totals.new_orders} previous={data.previous.new_orders} against={against} />
              </Tile>
              <Tile label={t("customerMessages")} value={fmt.number(data.totals.messages_in)} href="/inbox">
                <Delta current={data.totals.messages_in} previous={data.previous.messages_in} against={against} />
              </Tile>
            </Strip>
            {[
              [data.totals.received, data.previous.received],
              [data.totals.new_orders, data.previous.new_orders],
              [data.totals.messages_in, data.previous.messages_in],
            ].every(([, prev]) => Number(prev) === 0) && (
              <p className="mt-2 text-xs text-ink-subtle">{t("comparisonsNote", { against })}</p>
            )}
          </div>

          <Pipeline data={data} />

          <LeadsSection data={data} against={against} />

          <div className="grid min-w-0 gap-6 lg:grid-cols-[3fr_2fr]">
            <Panel title={t("channelPerfTitle")} description={t("channelPerfDesc")}>
              <Channels data={data} />
            </Panel>
            <Panel title={t("chatToOrderTitle")} description={t("chatToOrderDesc")}>
              <Funnel data={data} />
            </Panel>
          </div>

          <Panel title={t("replyTitle")} description={t("replyDesc")}>
            <ReplySpeed data={data} />
          </Panel>

          <div className="grid min-w-0 gap-6 lg:grid-cols-3">
            <Panel title={t("foundTitle")} description={t("foundDesc")}>
              <BarList
                empty={t("noSales")}
                rows={data.lead_sources.map((r) => ({
                  key: r.lead_source ?? "none",
                  label: r.lead_source ? labels.leadSource(r.lead_source) : t("notRecorded"),
                  value: Number(r.sales),
                  display: fmt.money(r.sales, data.currency),
                  detail: t("orderCount", { count: r.orders }),
                }))}
              />
            </Panel>
            <Panel title={t("statusTitle")} description={t("statusDesc")}>
              <BarList
                empty={t("noOrders")}
                rows={Object.entries(data.orders_by_status)
                  .filter(([, n]) => n > 0)
                  .map(([status, n]) => ({ key: status, label: labels.status(status), value: n, display: String(n) }))}
              />
            </Panel>
            <Panel title={t("customersTitle")} description={t("customersDesc")}>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-ink-muted">{t("newCustomers")}</dt>
                  <dd className="text-2xl font-semibold text-ink">{fmt.number(data.totals.new_customers)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-muted">{t("bought")}</dt>
                  <dd className="text-2xl font-semibold text-ink">{fmt.number(data.buyers.total)}</dd>
                </div>
                <div className="col-span-2 border-t border-line pt-3">
                  <dt className="text-sm text-ink-muted">{t("cameBack")}</dt>
                  <dd className="text-ink">
                    <span className="text-xl font-semibold">{data.buyers.returning}</span>{" "}
                    <span className="text-sm text-ink-muted">
                      {t("ofBuyers", { total: data.buyers.total })}
                    </span>
                  </dd>
                </div>
              </dl>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

