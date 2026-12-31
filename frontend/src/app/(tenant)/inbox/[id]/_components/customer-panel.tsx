"use client";

import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { type Customer360, formatPhone } from "@/lib/inbox";
import { type Lead, STAGE_TONE } from "@/lib/leads";
import { formatMoney, STATUS_TONE } from "@/lib/sales";

/** Who you're talking to, beside the chat on wide screens: spend, money owed, open lead, latest note. */
export function CustomerPanel({ customerId, openLeadId, canOrder }: { customerId: string; openLeadId: string | null; canOrder: boolean }) {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const time = useTimeText();
  const d = useDates();
  const customer = useQuery({
    queryKey: ["customer", customerId],
    queryFn: () => api<Customer360>("tenant", "GET", `/api/v1/customers/${customerId}`),
  });
  const lead = useQuery({
    queryKey: ["lead", openLeadId],
    queryFn: () => api<Lead>("tenant", "GET", `/api/v1/leads/${openLeadId}`),
    enabled: !!openLeadId,
  });
  const c = customer.data;
  const owed = Number(c?.sales.outstanding ?? 0);
  const place = c?.addresses.find((a) => a.is_default) ?? c?.addresses[0];
  const l = openLeadId ? lead.data : undefined;
  const due = l ? time.followup(l.next_followup_at) : null;
  return (
    <aside className="hidden w-72 shrink-0 flex-col gap-5 overflow-y-auto border-l border-line bg-surface p-4 xl:flex" aria-label={t("customerLabel")}>
      {!c ? (
        <Spinner />
      ) : (
        <>
          <div>
            <p className="text-base font-semibold text-ink">{c.display_name}</p>
            <p className="text-sm text-ink-muted">
              {[formatPhone(c.phone_e164), place ? [place.area, place.city].filter(Boolean).join(", ") : null].filter(Boolean).join(". ") ||
                t("noPhoneOrAddress")}
            </p>
            <p className="text-xs text-ink-subtle">{t("customerSince", { date: d.bsDate(c.first_seen_at) })}</p>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-ink-muted">{t("orders")}</dt>
            <dd className="tabular text-right font-semibold text-ink">{c.sales.orders}</dd>
            <dt className="text-ink-muted">{t("bought")}</dt>
            <dd className="tabular text-right font-semibold text-ink">{formatMoney(c.sales.total_sales, "NPR")}</dd>
            <dt className="text-ink-muted">{t("toCollect")}</dt>
            <dd className={cx("tabular text-right font-semibold", owed > 0 ? "text-attention-ink" : "text-ink")}>{formatMoney(owed, "NPR")}</dd>
          </dl>
          {l && (
            <section>
              <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">{t("openLead")}</h3>
              <div className="grid gap-2 rounded-panel border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/leads/${l.id}`} className="truncate text-sm font-semibold text-ink hover:text-primary">
                    {l.item_summary || l.lead_number}
                  </Link>
                  <Pill tone={STAGE_TONE[l.stage]}>{labels.stage(l.stage)}</Pill>
                </div>
                <p className="flex justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular">{Number(l.expected_value) > 0 ? formatMoney(l.expected_value, l.currency) : t("noValueYet")}</span>
                  {due && <span className={due.overdue ? "font-semibold text-danger" : undefined}>{t("followUp", { when: due.text })}</span>}
                </p>
                {canOrder && (
                  <Link
                    href={`/orders/new?lead=${l.id}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-control bg-primary px-3 py-1.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
                  >
                    <ShoppingBag className="size-4" aria-hidden />
                    {t("createOrder")}
                  </Link>
                )}
              </div>
            </section>
          )}
          {c.orders.length > 0 && (
            <section>
              <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">{t("recentOrders")}</h3>
              <ul className="grid gap-1">
                {c.orders.slice(0, 3).map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-2 rounded-control px-2 py-1.5 text-sm hover:bg-sunken">
                      <Pill tone={STATUS_TONE[o.status]}>{labels.status(o.status)}</Pill>
                      <span className="tabular text-ink">{formatMoney(o.grand_total, "NPR")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3 className="mb-1.5 text-xs font-semibold text-ink-muted">{t("teamNote")}</h3>
            {c.notes[0] ? (
              <p className="rounded-control bg-attention-soft px-3 py-2 text-sm text-attention-ink">{c.notes[0].body}</p>
            ) : (
              <p className="text-sm text-ink-subtle">{t("noNotes")}</p>
            )}
          </section>
          <Link href={`/customers/${c.id}`} className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <UserRound className="size-4" aria-hidden />
            {t("fullProfile")}
          </Link>
        </>
      )}
    </aside>
  );
}
