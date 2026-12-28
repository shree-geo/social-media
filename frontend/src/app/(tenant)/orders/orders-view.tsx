"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Plus, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { buttonClass } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { EmptyState } from "@/components/molecules/empty-state";
import { FilterBar, FilterSelect, SearchBox } from "@/components/molecules/filter-bar";
import { LoadMore } from "@/components/molecules/load-more";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Tab, TabList, TabPanel, Tabs } from "@/components/molecules/tabs";
import { useMe } from "@/components/tenant-shell";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { PAYMENT_TONE, STATUS_TONE, formatMoney, type OrderSummary } from "@/lib/sales";

const VIEWS = ["open", "all"] as const;
const STATUSES = ["NEW", "CONFIRMED", "PROCESSING", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REJECTED", "RETURNED"];

export function OrdersView() {
  const t = useTranslations("Orders");
  const labels = useLabels();
  const time = useTimeText();
  const me = useMe();
  const [view, setView] = useState<(typeof VIEWS)[number]>("open");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const search = useDeferredValue(q.trim());
  const canCreate = me.data?.permissions.includes("order.write") ?? false;

  const orders = useInfiniteQuery({
    queryKey: ["orders", view, status, search],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "30" });
      if (view === "open") params.set("open_only", "true");
      if (status) params.set("status", status);
      if (search) params.set("q", search);
      if (pageParam) params.set("cursor", pageParam);
      return api<{ items: OrderSummary[]; next_cursor: string | null }>("tenant", "GET", `/api/v1/orders?${params}`);
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const items = orders.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <PageFrame width="wide">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          canCreate && (
            <Link href="/orders/new" className={buttonClass("primary")}>
              <Plus className="size-4" aria-hidden />
              {t("newOrder")}
            </Link>
          )
        }
      />
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
        <FilterBar>
          <TabList label={t("show")}>
            {VIEWS.map((v) => (
              <Tab key={v} value={v}>
                {v === "open" ? t("viewOpen") : t("viewAll")}
              </Tab>
            ))}
          </TabList>
          <FilterSelect label={t("status")} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t("anyStatus")}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {labels.status(value)}
              </option>
            ))}
          </FilterSelect>
          <SearchBox label={t("searchLabel")} placeholder={t("searchPlaceholder")} value={q} onChange={setQ} />
        </FilterBar>

        <TabPanel value={view}>
          {orders.isPending ? null : items.length === 0 ? (
            <div className="rounded-panel border border-line bg-surface">
              <EmptyState icon={ShoppingBag} title={view === "open" ? t("emptyOpenTitle") : t("emptyAllTitle")}>
                {t.rich("emptyBody", { b: (chunks) => <strong>{chunks}</strong> })}
              </EmptyState>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-panel border border-line bg-surface">
              <li
                aria-hidden
                className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9.5rem_7rem_8rem] gap-4 border-b border-line bg-sunken/60 px-4 py-2 text-xs font-semibold text-ink-muted md:grid"
              >
                <span>{t("colOrder")}</span>
                <span>{t("colCustomer")}</span>
                <span>{t("colStatus")}</span>
                <span>{t("colPayment")}</span>
                <span className="text-right">{t("colAmount")}</span>
              </li>
              {items.map((o) => (
                <li key={o.id} className="border-b border-line last:border-b-0">
                  <Link
                    href={`/orders/${o.id}`}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-sunken/60 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_9.5rem_7rem_8rem] md:gap-x-4"
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="tabular font-medium text-ink">{o.order_number}</span>
                        <span className="md:hidden">
                          <Pill tone={STATUS_TONE[o.status]}>{labels.status(o.status)}</Pill>
                        </span>
                      </span>
                      <span className="block truncate text-sm text-ink-muted md:hidden">
                        {o.customer.display_name} · {labels.channel(o.source_channel)}
                      </span>
                      <span className="hidden text-sm text-ink-subtle md:block">{time.listTime(o.created_at)}</span>
                    </span>
                    <span className="hidden min-w-0 md:block">
                      <span className="block truncate text-ink">{o.customer.display_name}</span>
                      <span className="block text-sm text-ink-muted">{labels.channel(o.source_channel)}</span>
                    </span>
                    <span className="hidden md:block">
                      <Pill tone={STATUS_TONE[o.status]}>{labels.status(o.status)}</Pill>
                    </span>
                    <span className="hidden md:block">
                      <Pill tone={PAYMENT_TONE[o.payment_status] ?? "new"}>{labels.paymentStatus(o.payment_status)}</Pill>
                    </span>
                    <span className="text-right">
                      <span className="tabular block font-semibold text-ink">{formatMoney(o.grand_total, o.currency)}</span>
                      <span className="block text-xs text-ink-subtle md:hidden">
                        {labels.paymentStatus(o.payment_status)} · {time.listTime(o.created_at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
              {orders.hasNextPage && (
                <li className="p-3">
                  <LoadMore onClick={() => orders.fetchNextPage()} />
                </li>
              )}
            </ul>
          )}
        </TabPanel>
      </Tabs>
    </PageFrame>
  );
}
