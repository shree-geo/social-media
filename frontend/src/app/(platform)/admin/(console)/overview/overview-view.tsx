"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { SubscriptionPill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useLabels } from "@/hooks/use-labels";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { cx } from "@/lib/cx";
import { adDay, bsDay } from "@/lib/dates";
import { type AttentionItem, type MoneyTotal, type Overview } from "@/lib/platform";
import { currencyPrefix, formatMoney } from "@/lib/sales";

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("Admin");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

const money = (totals: MoneyTotal[]) =>
  totals.length === 0 ? "Rs. 0" : totals.map((t) => `${currencyPrefix(t.currency)} ${formatMoney(t.amount)}`).join(" + ");

function Tile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "attention" }) {
  return (
    <div className="rounded-panel border border-line bg-surface p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className={cx("tabular mt-1 text-2xl font-semibold", tone === "attention" ? "text-attention-ink" : "text-ink")}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-subtle">{hint}</p>}
    </div>
  );
}

function useWhen() {
  const t = useTranslations("Admin");
  return (item: AttentionItem): string => {
    const d = item.days_remaining;
    if (d < 0) return t("daysAgo", { count: -d });
    if (d === 0) return t("today");
    return t("inDays", { count: d });
  };
}

function ContactCell({ item }: { item: AttentionItem }) {
  if (!item.owner_name && !item.owner_phone && !item.owner_email) return <span className="text-ink-subtle">–</span>;
  return (
    <div className="text-sm">
      {item.owner_name && <p className="text-ink">{item.owner_name}</p>}
      {item.owner_phone && (
        <a href={`tel:${item.owner_phone}`} className="tabular block text-primary hover:underline">
          {item.owner_phone}
        </a>
      )}
      {item.owner_email && (
        <a href={`mailto:${item.owner_email}`} className="block break-all text-primary hover:underline">
          {item.owner_email}
        </a>
      )}
    </div>
  );
}

function AttentionTable({ items, empty, label }: { items: AttentionItem[]; empty: string; label: string }) {
  const t = useTranslations("Admin");
  const labels = useLabels();
  const when = useWhen();
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
        <CheckCircle2 className="size-5 text-success" aria-hidden />
        {empty}
      </div>
    );
  }
  return (
    <TableCard label={label}>
      <Table minWidth={760}>
        <Thead>
          <Tr>
            <Th>{t("colBusiness")}</Th>
            <Th>{t("colPackage")}</Th>
            <Th>{t("colRunsOut")}</Th>
            <Th align="right">{t("colRenewal")}</Th>
            <Th>{t("colOwner")}</Th>
          </Tr>
        </Thead>
        <Tbody>
          {items.map((item) => (
            <Tr key={item.tenant_id}>
              <Td>
                <Link href={`/admin/tenants/${item.tenant_id}`} className="font-medium text-primary hover:underline">
                  {item.business_name}
                </Link>
                <div className="mt-1">
                  <SubscriptionPill status={item.status} />
                </div>
              </Td>
              <Td className="text-ink-muted">
                {item.plan_name}
                <p className="text-xs text-ink-subtle">{labels.billingCycle(item.billing_cycle)}</p>
              </Td>
              <Td title={adDay(item.expiry_date)}>
                <p className={cx("tabular font-medium", item.days_remaining <= 3 ? "text-attention-ink" : "text-ink")}>{when(item)}</p>
                <p className="tabular text-sm text-ink-muted">{bsDay(item.expiry_date)}</p>
              </Td>
              <Td align="right" numeric className="text-ink">
                {currencyPrefix(item.currency)} {formatMoney(item.amount_per_period)}
              </Td>
              <Td>
                <ContactCell item={item} />
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </TableCard>
  );
}

export function OverviewView() {
  const t = useTranslations("Admin");
  const message = useMessage();
  const router = useRouter();
  const [days, setDays] = useState(14);
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  const isSupport = me.data?.role === "PLATFORM_SUPPORT";
  const overview = useQuery({
    queryKey: ["platform-overview", days],
    enabled: me.data !== undefined && !isSupport,
    queryFn: () => api<Overview>("platform", "GET", `/api/v1/platform/overview?expiring_within_days=${days}`),
  });

  useEffect(() => {
    if (isSupport) router.replace("/admin/tenants"); // revenue is for admins; support works from the business list
  }, [isSupport, router]);

  const data = overview.data;
  return (
    <PageFrame as="div" width="full">
      <PageHeader title={t("ovTitle")} description={t("ovDesc")} />
      {overview.isPending && <Spinner />}
      {overview.isError && <Alert>{message(overview.error)}</Alert>}
      {data && (
        <>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              label={t("mrr")}
              value={money(data.mrr)}
              hint={t("mrrHint")}
            />
            <Tile
              label={t("atRisk")}
              value={money(data.at_risk)}
              hint={t("atRiskHint")}
              tone={data.at_risk.length > 0 ? "attention" : undefined}
            />
            <Tile label={t("paying")} value={String(data.counts.ACTIVE ?? 0)} hint={t("onTrial", { count: data.counts.TRIAL ?? 0 })} />
            <Tile
              label={t("lapsed")}
              value={String((data.counts.GRACE ?? 0) + (data.counts.EXPIRED ?? 0) + (data.counts.SUSPENDED ?? 0))}
              hint={t("lapsedHint", { grace: data.counts.GRACE ?? 0, expired: data.counts.EXPIRED ?? 0, suspended: data.counts.SUSPENDED ?? 0 })}
            />
          </div>

          <section className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                <CalendarClock className="size-5 text-ink-muted" aria-hidden />
                {t("runningOut")}
                <span className="tabular text-sm font-normal text-ink-muted">{data.expiring.length}</span>
              </h2>
              <label className="flex items-center gap-2 text-sm text-ink-muted">
                {t("showNext")}
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="min-h-9 rounded-control border border-line-strong bg-surface px-2 text-ink"
                >
                  {[7, 14, 30, 60, 90].map((n) => (
                    <option key={n} value={n}>
                      {t("daysOption", { count: n })}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <AttentionTable label={t("runningOut")} items={data.expiring} empty={t("nobodyRunsOut", { days: data.expiring_within_days })} />
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ink">
              {t("overdue")}
              <span className="tabular text-sm font-normal text-ink-muted">{data.overdue.length}</span>
            </h2>
            <AttentionTable label={t("overdue")} items={data.overdue} empty={t("noOverdue")} />
          </section>
        </>
      )}
    </PageFrame>
  );
}
