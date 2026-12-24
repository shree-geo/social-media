"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ShoppingBag, Target } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Pill } from "@/components/atoms/pill";
import { StageSelect } from "@/components/lead-actions";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { type Lead } from "@/lib/leads";
import { formatMoney } from "@/lib/sales";

/** The chat's open lead: stage, owner, follow-up, and the way to an order. */
export function LeadStrip({ leadId, canWrite, canOrder }: { leadId: string; canWrite: boolean; canOrder: boolean }) {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const time = useTimeText();
  const lead = useQuery({
    queryKey: ["lead", leadId],
    queryFn: () => api<Lead>("tenant", "GET", `/api/v1/leads/${leadId}`),
  });
  if (!lead.data) return <div className="h-12 border-b border-line bg-primary-soft/40" aria-hidden />;
  const l = lead.data;
  const due = time.followup(l.next_followup_at);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-primary-soft/40 px-3 py-2 sm:px-4">
      <Link href={`/leads/${l.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <Target className="size-4" aria-hidden />
        {l.lead_number}
      </Link>
      {canWrite ? <StageSelect lead={l} /> : <Pill tone="primary">{labels.stage(l.stage)}</Pill>}
      <span className="min-w-0 truncate text-sm text-ink-muted">
        {l.item_summary || (
          <Link href={`/leads/${l.id}`} className="text-primary hover:underline">
            {t("addProducts")}
          </Link>
        )}
        {Number(l.expected_value) > 0 && <span className="tabular"> · {formatMoney(l.expected_value, l.currency)}</span>}
      </span>
      <span className="text-sm text-ink-muted">{l.assigned_to ? l.assigned_to.full_name : t("noOwner")}</span>
      {due && (
        <span className={cx("inline-flex items-center gap-1 text-sm", due.overdue ? "font-semibold text-danger" : "text-ink-muted")}>
          <CalendarClock className="size-4" aria-hidden />
          {due.text}
        </span>
      )}
      {canOrder && (
        <Link
          href={`/orders/new?lead=${l.id}`}
          className="ml-auto inline-flex items-center gap-1.5 rounded-control bg-primary px-3 py-1.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
        >
          <ShoppingBag className="size-4" aria-hidden />
          {t("convertToOrder")}
        </Link>
      )}
    </div>
  );
}
