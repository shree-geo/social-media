"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { type Dashboard } from "@/lib/reports";

/** Open orders per stage, each in its stage color, so a pile-up is visible at a glance. */
export function Pipeline({ data }: { data: Dashboard }) {
  const t = useTranslations("Reports");
  const fmt = useReportFormat();
  const by = data.snapshot.open_by_status ?? {};
  const pick = (...statuses: string[]) =>
    statuses.reduce(
      (acc, s) => ({ orders: acc.orders + (by[s]?.orders ?? 0), value: acc.value + Number(by[s]?.value ?? 0) }),
      { orders: 0, value: 0 },
    );
  const stages = [
    { key: "new", label: t("stageNew"), ...pick("NEW"), className: "bg-stage-new-soft text-stage-new" },
    { key: "confirmed", label: t("stageConfirmed"), ...pick("CONFIRMED", "PROCESSING"), className: "bg-stage-confirmed-soft text-stage-confirmed" },
    { key: "ready", label: t("stageReady"), ...pick("READY_FOR_DELIVERY"), className: "bg-stage-ready-soft text-stage-ready" },
    { key: "out", label: t("stageOut"), ...pick("OUT_FOR_DELIVERY"), className: "bg-stage-out-soft text-stage-out" },
  ];
  return (
    <section aria-labelledby="pipeline">
      <header className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="pipeline" className="font-semibold text-ink">
          {t("pipelineTitle")}
        </h2>
        <Link href="/orders" className="rounded-control px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
          {t("allOrders")}
        </Link>
      </header>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stages.map((s) => (
          <li key={s.key} className={cx("rounded-panel px-4 py-3", s.className)}>
            <p className="text-sm font-semibold">{s.label}</p>
            <p className="mt-0.5 flex items-baseline gap-2">
              <span className="figure text-2xl text-ink">{s.orders}</span>
              {s.orders > 0 && <span className="tabular text-xs text-ink-muted">{fmt.money(s.value, data.currency)}</span>}
            </p>
          </li>
        ))}
        <li className="col-span-2 rounded-panel bg-stage-done-soft px-4 py-3 text-stage-done sm:col-span-1">
          <p className="text-sm font-semibold">{t("stageDelivered")}</p>
          <p className="mt-0.5 flex items-baseline gap-2">
            <span className="figure text-2xl text-ink">{data.snapshot.delivered_in_period}</span>
            <span className="text-xs text-ink-muted">{t("inThisPeriod")}</span>
          </p>
        </li>
      </ol>
    </section>
  );
}

/* Bars with labels (one hue; the label carries identity) ----------------------------------- */
