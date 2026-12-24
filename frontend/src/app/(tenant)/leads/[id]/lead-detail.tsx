"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, MessagesSquare, RotateCcw, ShoppingBag, UserRound, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button, buttonClass } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { LostDialog, useLeadError, useStageChange } from "@/components/lead-actions";
import { Alert } from "@/components/molecules/alert";
import { DetailLayout, DetailMain, DetailSide } from "@/components/molecules/detail-layout";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { useLabels } from "@/hooks/use-labels";
import { api } from "@/lib/api";
import { isOpen, type Lead, STAGE_TONE } from "@/lib/leads";
import { formatMoney } from "@/lib/sales";

import { FollowupPanel } from "./_components/followup-panel";
import { ItemsPanel } from "./_components/items-panel";
import { OwnerPanel } from "./_components/owner-panel";
import { StageStepper } from "./_components/stage-stepper";
import { Timeline } from "./_components/timeline";

export function LeadDetail() {
  const t = useTranslations("Leads");
  const labels = useLabels();
  const errorText = useLeadError();
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const canWrite = me.data?.permissions.includes("lead.write") ?? false;
  const canOrder = me.data?.permissions.includes("order.write") ?? false;
  const canChat = me.data?.permissions.includes("conversation.read") ?? false;
  const [losing, setLosing] = useState(false);
  const lead = useQuery({
    queryKey: ["lead", id],
    queryFn: () => api<Lead>("tenant", "GET", `/api/v1/leads/${id}`),
  });
  const reopen = useStageChange(lead.data ?? { id, version: 0, conversation_id: null });

  if (lead.isPending) return <Spinner />;
  if (!lead.data)
    return (
      <EmptyState icon={AlertCircle} title={t("notAvailable")}>
        {t("notAvailableBody")}
      </EmptyState>
    );
  const l = lead.data;
  const open = isOpen(l.stage);

  return (
    <PageFrame width="default">
      <PageHeader
        breadcrumbs={[{ label: t("title"), href: "/leads" }, { label: l.lead_number }]}
        leading={<Avatar name={l.customer.display_name} size="lg" />}
        title={l.customer.display_name}
        status={<Pill tone={STAGE_TONE[l.stage]}>{labels.stage(l.stage)}</Pill>}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 text-sm">
            <span className="tabular">{l.lead_number}</span>
            <span className="tabular">{formatMoney(l.expected_value, l.currency)}</span>
          </span>
        }
        actions={
          <>
            {l.conversation_id && canChat && (
              <Link href={`/inbox/${l.conversation_id}`} className={buttonClass("secondary")}>
                <MessagesSquare className="size-4" aria-hidden />
                {t("openChat")}
              </Link>
            )}
            <Link href={`/customers/${l.customer.id}`} className={buttonClass("secondary")}>
              <UserRound className="size-4" aria-hidden />
              {t("customer")}
            </Link>
          </>
        }
        primary={
          open && canOrder && (
            <Link href={`/orders/new?lead=${l.id}`} className={buttonClass("primary")}>
              <ShoppingBag className="size-4" aria-hidden />
              {t("convertToOrder")}
            </Link>
          )
        }
      />

      {l.stage === "WON" && l.won_order && (
        <Alert tone="success" title={t("wonTitle")}>
          {t.rich("wonBody", {
            order: l.won_order.order_number ?? "",
            link: (chunks) => (
              <Link href={`/orders/${l.won_order!.id}`} className="font-medium underline">
                {chunks}
              </Link>
            ),
          })}
        </Alert>
      )}
      {l.stage === "LOST" && (
        <Alert tone="warning" title={t("lostTitle", { reason: l.lost_reason ? labels.lostReason(l.lost_reason) : "" })}>
          {l.lost_note && <span className="block">{l.lost_note}</span>}
          {canWrite && (
            <Button size="sm" variant="secondary" icon={RotateCcw} className="mt-2" loading={reopen.isPending} onClick={() => reopen.mutate({ stage: "CONTACTED" })}>
              {t("reopen")}
            </Button>
          )}
          {reopen.isError && <span className="mt-2 block text-danger">{errorText(reopen.error)}</span>}
        </Alert>
      )}

      {open && (
        <div className="mb-6 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <StageStepper lead={l} canWrite={canWrite} />
          </div>
          {canWrite && (
            <Button variant="ghost" icon={XCircle} onClick={() => setLosing(true)}>
              {t("markLost")}
            </Button>
          )}
        </div>
      )}

      <DetailLayout>
        <DetailMain>
          <ItemsPanel lead={l} canWrite={canWrite} />
          <Timeline lead={l} canWrite={canWrite} />
        </DetailMain>
        <DetailSide>
          <FollowupPanel lead={l} canWrite={canWrite} />
          <OwnerPanel lead={l} />
        </DetailSide>
      </DetailLayout>
      {losing && <LostDialog lead={l} onClose={() => setLosing(false)} />}
    </PageFrame>
  );
}

