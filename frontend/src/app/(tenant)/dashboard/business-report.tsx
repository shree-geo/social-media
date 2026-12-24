"use client";

import { cx } from "@/lib/cx";
import { compactMoney, compactNumber, type Period, PERIODS } from "@/lib/reports";
import { LEAD_LABEL, STATUS_LABEL } from "@/lib/sales";

import { BarList, Channels, ReplySpeed } from "./_report/breakdowns";
import { Funnel, LeadsSection } from "./_report/leads-section";
import { Pipeline } from "./_report/pipeline";
import { Delta, Panel, type ReportQuery, Strip, Tile } from "./_report/report-parts";

export function BusinessReport({ report, period }: { report: ReportQuery; period: Period }) {
  const data = report.data;
  const against = PERIODS.find((p) => p.key === period)!.previous;

  return (
    <div className="grid min-w-0 gap-6" aria-busy={report.isFetching}>
      {report.isError && (
        <p className="rounded-control bg-danger-soft px-4 py-3 text-sm text-danger">
          Couldn&apos;t load the figures. Try again in a moment.
        </p>
      )}
      {!data ? (
        <div className="h-24 animate-pulse rounded-panel bg-sunken" aria-hidden />
      ) : (
        <div className={cx("grid min-w-0 gap-8 transition-opacity", report.isFetching && "opacity-60")}>
          <div>
            <Strip columns="sm:grid-cols-4">
              <Tile label="Money received" value={compactMoney(data.totals.received, data.currency)} href="/payments">
                <Delta current={data.totals.received} previous={data.previous.received} against={against} />
              </Tile>
              <Tile
                label="To collect"
                value={compactMoney(data.snapshot.outstanding, data.currency)}
                href="/orders"
                tone={Number(data.snapshot.outstanding) > 0 ? "attention" : "ink"}
              >
                <p className="mt-1 text-xs text-ink-muted">
                  {data.snapshot.outstanding_orders === 0
                    ? "Nothing owed right now"
                    : `On ${data.snapshot.outstanding_orders} ${data.snapshot.outstanding_orders === 1 ? "order" : "orders"}, right now`}
                </p>
              </Tile>
              <Tile label="New orders" value={compactNumber(data.totals.new_orders)} href="/orders">
                <Delta current={data.totals.new_orders} previous={data.previous.new_orders} against={against} />
              </Tile>
              <Tile label="Customer messages" value={compactNumber(data.totals.messages_in)} href="/inbox">
                <Delta current={data.totals.messages_in} previous={data.previous.messages_in} against={against} />
              </Tile>
            </Strip>
            {[
              [data.totals.received, data.previous.received],
              [data.totals.new_orders, data.previous.new_orders],
              [data.totals.messages_in, data.previous.messages_in],
            ].every(([, prev]) => Number(prev) === 0) && (
              <p className="mt-2 text-xs text-ink-subtle">Comparisons with the {against} appear once that period has activity.</p>
            )}
          </div>

          <Pipeline data={data} />

          <LeadsSection data={data} against={against} />

          <div className="grid min-w-0 gap-6 lg:grid-cols-[3fr_2fr]">
            <Panel title="Channel performance" description="Which channel brings in business">
              <Channels data={data} />
            </Panel>
            <Panel title="From chat to order" description="Customer chats in this period">
              <Funnel data={data} />
            </Panel>
          </div>

          <Panel title="How fast you reply" description="Per channel, for customer messages in this period">
            <ReplySpeed data={data} />
          </Panel>

          <div className="grid min-w-0 gap-6 lg:grid-cols-3">
            <Panel title="Where customers found you" description="Sales by lead source">
              <BarList
                empty="No sales in this period yet."
                rows={data.lead_sources.map((r) => ({
                  key: r.lead_source ?? "none",
                  label: r.lead_source ? (LEAD_LABEL[r.lead_source] ?? r.lead_source) : "Not recorded",
                  value: Number(r.sales),
                  display: compactMoney(r.sales, data.currency),
                  detail: `${r.orders} ${r.orders === 1 ? "order" : "orders"}`,
                }))}
              />
            </Panel>
            <Panel title="Orders by status" description="Orders created in this period">
              <BarList
                empty="No orders in this period yet."
                rows={Object.entries(data.orders_by_status)
                  .filter(([, n]) => n > 0)
                  .map(([status, n]) => ({ key: status, label: STATUS_LABEL[status] ?? status, value: n, display: String(n) }))}
              />
            </Panel>
            <Panel title="Customers" description="People who bought in this period">
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-ink-muted">New customers</dt>
                  <dd className="text-2xl font-semibold text-ink">{compactNumber(data.totals.new_customers)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-muted">Bought</dt>
                  <dd className="text-2xl font-semibold text-ink">{compactNumber(data.buyers.total)}</dd>
                </div>
                <div className="col-span-2 border-t border-line pt-3">
                  <dt className="text-sm text-ink-muted">Came back to buy again</dt>
                  <dd className="text-ink">
                    <span className="text-xl font-semibold">{data.buyers.returning}</span>{" "}
                    <span className="text-sm text-ink-muted">
                      of {data.buyers.total} {data.buyers.total === 1 ? "buyer" : "buyers"}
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

