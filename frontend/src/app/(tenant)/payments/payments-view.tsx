"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/molecules/empty-state";
import { FilterBar, FilterSelect } from "@/components/molecules/filter-bar";
import { Checkbox } from "@/components/molecules/form-fields";
import { LoadMore } from "@/components/molecules/load-more";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { formatMoney, type Payment } from "@/lib/sales";

export function PaymentsView() {
  const t = useTranslations("Payments");
  const labels = useLabels();
  const time = useTimeText();
  const [method, setMethod] = useState("");
  const [voided, setVoided] = useState(false);

  const payments = useInfiniteQuery({
    queryKey: ["payments", method, voided],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "30" });
      if (method) params.set("method", method);
      if (voided) params.set("include_voided", "true");
      if (pageParam) params.set("cursor", pageParam);
      return api<{ items: Payment[]; next_cursor: string | null }>("tenant", "GET", `/api/v1/payments?${params}`);
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const items = payments.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <PageFrame width="wide">
      <PageHeader title={t("title")} description={t("description")} />
      <FilterBar className="gap-x-4">
        <FilterSelect label={t("method")} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">{t("anyMethod")}</option>
          {["cash", "cod", "esewa", "khalti", "fonepay", "bank_transfer", "cheque", "other"].map((value) => (
            <option key={value} value={value}>
              {labels.paymentMethod(value)}
            </option>
          ))}
        </FilterSelect>
        <div className="-mb-5">
          <Checkbox label={t("showVoided")} checked={voided} onChange={(e) => setVoided(e.target.checked)} />
        </div>
      </FilterBar>

      {payments.isPending ? null : items.length === 0 ? (
        <div className="rounded-panel border border-line bg-surface">
          <EmptyState icon={Wallet} title={t("emptyTitle")}>
            {t("emptyBody")}
          </EmptyState>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-panel border border-line bg-surface">
          {items.map((p) => (
            <li key={p.id} className="border-b border-line last:border-b-0">
              <Link href={`/orders/${p.order.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-sunken/60">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{p.order.customer.name}</span>
                  <span className="block truncate text-sm text-ink-muted">
                    {labels.paymentMethod(p.method)}
                    {p.reference && ` · ${p.reference}`} · <span className="tabular">{p.order.order_number}</span>
                  </span>
                  {p.status === "voided" && <span className="block text-xs text-danger">{t("voided", { reason: p.void_reason ?? "" })}</span>}
                </span>
                <span className="text-right">
                  <span
                    className={cx(
                      "tabular block font-semibold",
                      p.status === "voided" ? "text-ink-subtle line-through" : p.type === "refund" ? "text-danger" : "text-ink",
                    )}
                  >
                    {p.type === "refund" ? "− " : ""}
                    {formatMoney(p.amount, p.currency)}
                  </span>
                  <span className="block text-xs text-ink-subtle">{time.listTime(p.paid_at)}</span>
                </span>
              </Link>
            </li>
          ))}
          {payments.hasNextPage && (
            <li className="p-3">
              <LoadMore onClick={() => payments.fetchNextPage()} />
            </li>
          )}
        </ul>
      )}
    </PageFrame>
  );
}
