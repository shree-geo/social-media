"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Alert, PageHeader, Spinner, SubscriptionPill, cx } from "@/components/ui";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { adDay, bsDay } from "@/lib/dates";
import { CYCLE_LABEL, type AttentionItem, type MoneyTotal, type Overview } from "@/lib/platform";
import { currencyPrefix, formatMoney } from "@/lib/sales";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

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

function when(item: AttentionItem): string {
  const d = item.days_remaining;
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} ago`;
  if (d === 0) return "Today";
  return `In ${d} day${d === 1 ? "" : "s"}`;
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

function AttentionTable({ items, empty }: { items: AttentionItem[]; empty: string }) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
        <CheckCircle2 className="size-5 text-success" aria-hidden />
        {empty}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-panel border border-line bg-surface">
      <table className="w-full min-w-[760px] text-left">
        <thead className="border-b border-line bg-sunken/60 text-sm text-ink-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Business</th>
            <th scope="col" className="px-4 py-3 font-medium">Package</th>
            <th scope="col" className="px-4 py-3 font-medium">Runs out</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Renewal</th>
            <th scope="col" className="px-4 py-3 font-medium">Owner</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.tenant_id} className="border-b border-line align-top last:border-b-0">
              <td className="px-4 py-3">
                <Link href={`/admin/tenants/${item.tenant_id}`} className="font-medium text-primary hover:underline">
                  {item.business_name}
                </Link>
                <div className="mt-1">
                  <SubscriptionPill status={item.status} />
                </div>
              </td>
              <td className="px-4 py-3 text-ink-muted">
                {item.plan_name}
                <p className="text-xs text-ink-subtle">{CYCLE_LABEL[item.billing_cycle] ?? item.billing_cycle}</p>
              </td>
              <td className="px-4 py-3" title={adDay(item.expiry_date)}>
                <p className={cx("tabular font-medium", item.days_remaining <= 3 ? "text-attention-ink" : "text-ink")}>{when(item)}</p>
                <p className="tabular text-sm text-ink-muted">{bsDay(item.expiry_date)}</p>
              </td>
              <td className="tabular px-4 py-3 text-right text-ink">
                {currencyPrefix(item.currency)} {formatMoney(item.amount_per_period)}
              </td>
              <td className="px-4 py-3">
                <ContactCell item={item} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OverviewView() {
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
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Overview" description="How the platform is doing, and which businesses need a call." />
      {overview.isLoading && <Spinner />}
      {overview.isError && <Alert>{message(overview.error)}</Alert>}
      {data && (
        <>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile
              label="Monthly recurring revenue"
              value={money(data.mrr)}
              hint="Paying businesses: package price minus discount, spread per month. Trials and lapsed businesses are not counted."
            />
            <Tile
              label="At risk"
              value={money(data.at_risk)}
              hint="Monthly value of businesses in their grace period"
              tone={data.at_risk.length > 0 ? "attention" : undefined}
            />
            <Tile label="Paying businesses" value={String(data.counts.ACTIVE ?? 0)} hint={`${data.counts.TRIAL ?? 0} on trial`} />
            <Tile
              label="Lapsed or suspended"
              value={String((data.counts.GRACE ?? 0) + (data.counts.EXPIRED ?? 0) + (data.counts.SUSPENDED ?? 0))}
              hint={`${data.counts.GRACE ?? 0} grace · ${data.counts.EXPIRED ?? 0} expired · ${data.counts.SUSPENDED ?? 0} suspended`}
            />
          </div>

          <section className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                <CalendarClock className="size-5 text-ink-muted" aria-hidden />
                Running out soon
                <span className="tabular text-sm font-normal text-ink-muted">{data.expiring.length}</span>
              </h2>
              <label className="flex items-center gap-2 text-sm text-ink-muted">
                Show the next
                <select
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="min-h-9 rounded-control border border-line-strong bg-surface px-2 text-ink"
                >
                  {[7, 14, 30, 60, 90].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <AttentionTable items={data.expiring} empty={`Nobody runs out in the next ${data.expiring_within_days} days.`} />
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ink">
              Overdue: grace or expired
              <span className="tabular text-sm font-normal text-ink-muted">{data.overdue.length}</span>
            </h2>
            <AttentionTable items={data.overdue} empty="No overdue businesses." />
          </section>
        </>
      )}
    </div>
  );
}
