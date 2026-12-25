"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Pill } from "@/components/atoms/pill";
import { ContactLine, DeliveryActions } from "@/components/fulfilment";
import { EmptyState } from "@/components/molecules/empty-state";
import { LoadMore } from "@/components/molecules/load-more";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Tab, TabList, TabPanel, Tabs } from "@/components/molecules/tabs";
import { useMe } from "@/components/tenant-shell";
import { useLabels } from "@/hooks/use-labels";
import { api } from "@/lib/api";
import { DELIVERY_TONE, addressText, formatMoney, type Delivery } from "@/lib/sales";

const VIEWS = ["mine", "today", "open", "all"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = { mine: "viewMine", today: "viewToday", open: "viewOpen", all: "viewAll" } as const;
const EMPTY_KEY = { mine: "emptyMine", today: "emptyToday", open: "emptyOpen", all: "emptyAll" } as const;

function DeliveryCard({ d, canWrite, canRecordCash, onChanged }: { d: Delivery; canWrite: boolean; canRecordCash: boolean; onChanged: () => void }) {
  const t = useTranslations("Deliveries");
  const labels = useLabels();
  const address = addressText(d.delivery_address);
  return (
    <li className="grid gap-2 border-b border-line px-4 py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-ink">{d.contact_name ?? d.order.customer.name}</span>
          <Pill tone={DELIVERY_TONE[d.status]}>{labels.deliveryStatus(d.status)}</Pill>
        </div>
        {Number(d.cod_amount) > 0 && !["DELIVERED", "CANCELLED", "RETURNED"].includes(d.status) && (
          <span className="tabular rounded-control bg-attention-soft px-2 py-0.5 text-sm font-semibold text-ink">
            {t("collect", { amount: formatMoney(d.cod_amount, d.order.currency) })}
          </span>
        )}
      </div>
      {address && (
        <p className="flex items-start gap-1.5 text-sm text-ink">
          <MapPin className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden />
          {address}
        </p>
      )}
      <ContactLine delivery={d} />
      <p className="text-xs text-ink-subtle">
        <Link href={`/orders/${d.order.id}`} className="tabular text-primary hover:underline">
          {d.order.order_number}
        </Link>{" "}
        · {d.delivery_number} · {d.method === "courier" ? d.courier_name : labels.deliveryMethod(d.method)}
        {d.assigned_to && ` · ${d.assigned_to.name}`}
        {d.scheduled_date && ` · ${d.scheduled_date}`}
      </p>
      {canWrite && <DeliveryActions delivery={d} canRecordCash={canRecordCash} onChanged={onChanged} />}
    </li>
  );
}

export function DeliveriesView() {
  const t = useTranslations("Deliveries");
  const me = useMe();
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>("mine");
  const can = (p: string) => me.data?.permissions.includes(p) ?? false;

  const deliveries = useInfiniteQuery({
    queryKey: ["deliveries", view],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ view, limit: "30" });
      if (pageParam) params.set("cursor", pageParam);
      return api<{ items: Delivery[]; next_cursor: string | null }>("tenant", "GET", `/api/v1/deliveries?${params}`);
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const items = deliveries.data?.pages.flatMap((p) => p.items) ?? [];
  const changed = () => {
    void queryClient.invalidateQueries({ queryKey: ["deliveries"] });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  return (
    <PageFrame width="wide">
      <PageHeader title={t("title")} description={t("description")} />
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
        <TabList label={t("show")} fill className="mb-4">
          {VIEWS.map((v) => (
            <Tab key={v} value={v}>
              {t(VIEW_KEY[v])}
            </Tab>
          ))}
        </TabList>
        <TabPanel value={view}>
          {deliveries.isPending ? null : items.length === 0 ? (
            <div className="rounded-panel border border-line bg-surface">
              <EmptyState icon={Truck} title={t(EMPTY_KEY[view])}>
                {t.rich("emptyBody", { b: (chunks) => <strong>{chunks}</strong> })}
              </EmptyState>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-panel border border-line bg-surface">
              {items.map((d) => (
                <DeliveryCard key={d.id} d={d} canWrite={can("delivery.write")} canRecordCash={can("payment.write")} onChanged={changed} />
              ))}
              {deliveries.hasNextPage && (
                <li className="p-3">
                  <LoadMore onClick={() => deliveries.fetchNextPage()} />
                </li>
              )}
            </ul>
          )}
        </TabPanel>
      </Tabs>
    </PageFrame>
  );
}
