"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, MessageCircle, Plus, ReceiptText, Truck, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button, buttonClass } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { ContactLine, DeliveryActions, NewDeliveryForm, RecordPaymentForm, VoidPaymentForm } from "@/components/fulfilment";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { DetailLayout, DetailMain, DetailSide } from "@/components/molecules/detail-layout";
import { NextStep } from "@/components/molecules/next-step";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import { addressText, DELIVERY_TONE, formatMoney, NEEDS_REASON, type Order, type Payment, PAYMENT_TONE, STATUS_TONE } from "@/lib/sales";

import { MoreMenu } from "./_components/more-menu";
import { OrderHistory } from "./_components/order-history";
import { OrderItems } from "./_components/order-items";
import { Progress, STEP_RANK } from "./_components/progress";
import { ReasonDialog } from "./_components/reason-dialog";
import { SideBox } from "./_components/side-box";

export function OrderDetail() {
  const t = useTranslations("Orders");
  const labels = useLabels();
  const dates = useDates();
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ kind: "status"; status: string } | { kind: "invoice"; invoiceId: string } | null>(null);
  const [sheet, setSheet] = useState<"delivery" | "payment" | "refund" | { void: Payment } | null>(null);
  const can = (p: string) => me.data?.permissions.includes(p) ?? false;

  const order = useQuery({ queryKey: ["order", id], queryFn: () => api<Order>("tenant", "GET", `/api/v1/orders/${id}`) });

  const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : t("failed"));
  const refresh = () => {
    setError(null);
    setAsking(null);
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["order", id] });
    void queryClient.invalidateQueries({ queryKey: ["deliveries"] });
    void queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  const move = useMutation({
    mutationFn: (v: { status: string; reason?: string }) => api<Order>("tenant", "POST", `/api/v1/orders/${id}/status`, v),
    onSuccess: (data) => {
      queryClient.setQueryData(["order", id], data);
      refresh();
    },
    onError,
  });
  const issue = useMutation({ mutationFn: () => api("tenant", "POST", `/api/v1/orders/${id}/invoice`), onSuccess: refresh, onError });
  const cancelInvoice = useMutation({
    mutationFn: (v: { invoiceId: string; reason: string }) => api("tenant", "POST", `/api/v1/invoices/${v.invoiceId}/cancel`, { reason: v.reason }),
    onSuccess: refresh,
    onError,
  });

  if (order.isPending) return <Spinner />;
  if (order.isError) {
    return (
      <PageFrame width="wide">
        <Alert tone="error">{t("couldntOpen")}</Alert>
      </PageFrame>
    );
  }

  const o = order.data;
  const tot = o.totals;
  const forward = o.allowed_next.filter((s) => !NEEDS_REASON.has(s));
  // A delivered order is returned from its delivery card, which keeps both records in step.
  const delivered = o.deliveries.some((d) => d.status === "DELIVERED");
  const stops = o.allowed_next.filter((s) => NEEDS_REASON.has(s) && !(s === "RETURNED" && delivered));
  const liveInvoice = o.invoices.find((v) => v.status === "ISSUED");
  const canInvoice = can("invoice.write") && !liveInvoice && !["NEW", "CANCELLED", "REJECTED"].includes(o.status);
  const openDelivery = o.deliveries.find((d) => !["DELIVERED", "FAILED", "RETURNED", "CANCELLED"].includes(d.status));
  const address = o.delivery_address ? Object.values(o.delivery_address).filter(Boolean).join(", ") : null;
  const due = Number(tot.amount_due);
  const paid = Number(tot.amount_paid);
  const total = Number(tot.grand_total);
  const stopped = ["CANCELLED", "REJECTED", "RETURNED"].includes(o.status);
  const canSendDelivery =
    can("delivery.write") && !openDelivery && ["CONFIRMED", "PROCESSING", "READY_FOR_DELIVERY"].includes(o.status);
  const canRecordPayment = can("payment.write") && due > 0 && !["CANCELLED", "REJECTED"].includes(o.status);

  // One primary action: the next step in the flow. Everything else goes under "More".
  const ranked = [...forward].sort((x, y) => STEP_RANK[x] - STEP_RANK[y]);
  const primary: { key: string; label: string; icon?: typeof Truck; run: () => void; busy?: boolean } | null = !can("order.write")
    ? canSendDelivery
      ? { key: "delivery", label: t("sendForDelivery"), icon: Truck, run: () => setSheet("delivery") }
      : null
    : o.status === "READY_FOR_DELIVERY" && canSendDelivery
      ? { key: "delivery", label: t("sendForDelivery"), icon: Truck, run: () => setSheet("delivery") }
      : ranked[0]
        ? {
            key: ranked[0],
            label: labels.statusAction(ranked[0]),
            run: () => move.mutate({ status: ranked[0] }),
            busy: move.isPending && move.variables?.status === ranked[0],
          }
        : canSendDelivery
          ? { key: "delivery", label: t("sendForDelivery"), icon: Truck, run: () => setSheet("delivery") }
          : null;
  const moreActions = [
    ...(can("order.write") ? ranked.filter((s) => primary?.key !== s) : []).map((s) => ({
      key: s,
      label: labels.statusAction(s),
      danger: false,
      run: () => move.mutate({ status: s }),
    })),
    ...(canSendDelivery && primary?.key !== "delivery"
      ? [{ key: "delivery", label: t("sendForDelivery"), danger: false, run: () => setSheet("delivery") }]
      : []),
    ...(can("order.write") ? stops : []).map((s) => ({
      key: s,
      label: labels.statusAction(s),
      danger: true,
      run: () => setAsking({ kind: "status", status: s }),
    })),
  ];
  const placedAt = o.history[0]?.at;

  return (
    <PageFrame width="wide">
      <PageHeader
        breadcrumbs={[{ label: t("title"), href: "/orders" }, { label: o.order_number }]}
        title={o.order_number}
        titleClassName="tabular"
        status={<Pill tone={STATUS_TONE[o.status]}>{labels.status(o.status)}</Pill>}
        description={
          <p>
            <Link href={`/customers/${o.customer.id}`} className="font-medium text-ink hover:underline">
              {o.customer.display_name}
            </Link>
            , {labels.channel(o.source_channel)}
            {placedAt && t("orderedOn", { when: dates.shortDay(placedAt) })}
            {o.lead_source && t("foundVia", { source: labels.leadSource(o.lead_source) })}
          </p>
        }
        actions={
          o.source_conversation_id && (
            <Link href={`/inbox/${o.source_conversation_id}`} className={buttonClass("secondary")}>
              <MessageCircle className="size-4" aria-hidden />
              {t("openChat")}
            </Link>
          )
        }
        menu={moreActions.length > 0 && <MoreMenu actions={moreActions} />}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <Progress order={o} />

      {primary && !stopped && (
        <div className="mt-6">
          <NextStep
            title={primary.label}
            action={
              <Button icon={primary.icon} loading={primary.busy} onClick={primary.run}>
                {primary.label}
              </Button>
            }
          >
            {t.has(`nextStep_${primary.key}`) ? t(`nextStep_${primary.key}`) : ""}
          </NextStep>
        </div>
      )}

      <DetailLayout className="mt-6">
        <DetailMain>
          <OrderItems order={o} />

          {o.notes && (
            <Panel title={t("notes")}>
              <p className="whitespace-pre-wrap text-sm text-ink-muted">{o.notes}</p>
            </Panel>
          )}

          <OrderHistory order={o} />
        </DetailMain>

        <DetailSide>
          {can("payment.read") && (
            <section
              aria-labelledby="payment-title"
              className={cx(
                "rounded-panel border bg-surface",
                due > 0 && !stopped ? "border-attention shadow-[inset_4px_0_0_var(--sc-attention)]" : "border-line",
              )}
            >
              <div className="grid gap-3 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="payment-title" className="font-semibold text-ink">
                    {t("payment")}
                  </h2>
                  <Pill tone={PAYMENT_TONE[tot.payment_status] ?? "new"}>{labels.paymentStatus(tot.payment_status)}</Pill>
                </div>
                <p className="figure text-2xl text-ink">
                  {due > 0 ? t("dueAmount", { amount: formatMoney(due, tot.currency) }) : paid > 0 ? t("paidInFull") : formatMoney(total, tot.currency)}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
                  <div className="h-full rounded-full bg-stage-done" style={{ width: `${total > 0 ? Math.min(100, (paid / total) * 100) : 0}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
                  <span>{paid > 0 ? t("receivedOf", { paid: formatMoney(paid, tot.currency), total: formatMoney(total, tot.currency) }) : t("nothingReceived")}</span>
                  <span className="flex gap-1">
                    {can("payment.write") && paid > 0 && (
                      <Button size="sm" variant="quiet" icon={Undo2} onClick={() => setSheet("refund")}>
                        {t("refund")}
                      </Button>
                    )}
                    {canRecordPayment && (
                      <Button size="sm" variant="secondary" icon={Plus} onClick={() => setSheet("payment")}>
                        {t("recordPayment")}
                      </Button>
                    )}
                  </span>
                </div>
              </div>
              {o.payments.length > 0 && (
                <ul className="divide-y divide-line border-t border-line">
                  {o.payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className={cx("font-medium", p.status === "voided" ? "text-ink-subtle line-through" : "text-ink")}>
                          <span className="tabular">
                            {p.type === "refund" ? "− " : ""}
                            {formatMoney(p.amount, p.currency)}
                          </span>{" "}
                          <span className="font-normal text-ink-muted">
                            {p.type === "refund" ? t("refunded") : t("by")} {labels.paymentMethod(p.method)}
                          </span>
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {[p.payment_number, dates.shortDay(p.paid_at), p.reference && t("ref", { ref: p.reference }), p.recorded_by?.name].filter(Boolean).join(". ")}
                        </p>
                        {p.status === "voided" && <p className="text-xs text-danger">{t("voided", { reason: p.void_reason ?? "" })}</p>}
                      </div>
                      {p.status === "recorded" && can("payment.write") && (
                        <Button size="sm" variant="ghost" onClick={() => setSheet({ void: p })}>
                          {t("void")}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {can("delivery.read") && (
            <SideBox
              title={t("delivery")}
              action={
                canSendDelivery &&
                primary?.key !== "delivery" && (
                  <Button size="sm" variant="quiet" icon={Truck} onClick={() => setSheet("delivery")}>
                    {t("send")}
                  </Button>
                )
              }
            >
              {o.deliveries.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  {address ? t("toAddress", { address }) : t("noAddressYet")}
                  {o.status === "NEW" && ` ${t("confirmToSend")}`}
                </p>
              ) : (
                <ul className="-mx-5 -mb-4 divide-y divide-line border-t border-line">
                  {o.deliveries.map((d) => (
                    <li key={d.id} className="grid gap-2 px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular font-medium text-ink">{d.delivery_number}</span>
                        <Pill tone={DELIVERY_TONE[d.status]}>{labels.deliveryStatus(d.status)}</Pill>
                      </div>
                      <p className="text-sm text-ink-muted">
                        {[
                          d.method === "courier" ? d.courier_name : labels.deliveryMethod(d.method),
                          d.assigned_to?.name,
                          d.scheduled_date && dates.bsDay(d.scheduled_date),
                        ]
                          .filter(Boolean)
                          .join(". ")}
                      </p>
                      <p className="text-sm text-ink-muted">
                        {addressText(d.delivery_address) || t("noAddress")}
                        {Number(d.cod_amount) > 0 && d.allowed_next.some((n) => n === "DELIVERED") && (
                          <span className="tabular font-medium text-attention-ink"> {t("collect", { amount: formatMoney(d.cod_amount, d.order.currency) })}</span>
                        )}
                        {d.tracking_reference && `. ${t("tracking", { ref: d.tracking_reference })}`}
                      </p>
                      <ContactLine delivery={d} />
                      {d.history.at(-1)?.note && <p className="text-sm text-ink-subtle">“{d.history.at(-1)?.note}”</p>}
                      {can("delivery.write") && <DeliveryActions delivery={d} canRecordCash={can("payment.write")} onChanged={refresh} />}
                    </li>
                  ))}
                </ul>
              )}
            </SideBox>
          )}

          <SideBox
            title={t("invoice")}
            action={
              canInvoice && (
                <Button size="sm" variant="quiet" icon={ReceiptText} loading={issue.isPending} onClick={() => issue.mutate()}>
                  {t("makeInvoice")}
                </Button>
              )
            }
          >
            {o.invoices.length === 0 ? (
              <p className="text-sm text-ink-muted">
                {o.status === "NEW" ? t("confirmFirst") : t("noInvoiceYet")}
              </p>
            ) : (
              <ul className="-mx-5 -mb-4 divide-y divide-line border-t border-line">
                {o.invoices.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className={cx("tabular font-medium", v.status === "CANCELLED" ? "text-ink-subtle line-through" : "text-ink")}>
                        {v.invoice_number ?? t("draft")}
                      </p>
                      <p className="text-xs text-ink-subtle">
                        {v.status === "CANCELLED" ? t("cancelled") : t("issued", { date: v.issue_date ? dates.bsDate(v.issue_date) : "" })}.{" "}
                        {formatMoney(v.grand_total, tot.currency)}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <a
                        href={`/api/v1/invoices/${v.id}/pdf`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex min-h-9 items-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-sunken"
                      >
                        <FileText className="size-4" aria-hidden />
                        {t("pdf")}
                      </a>
                      {v.status === "ISSUED" && can("invoice.write") && (
                        <Button size="sm" variant="ghost" onClick={() => setAsking({ kind: "invoice", invoiceId: v.id })}>
                          {t("cancel")}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SideBox>

          {o.lead && (
            <Link href={`/leads/${o.lead.id}`} className="text-sm font-medium text-primary hover:underline">
              {t("fromLead", { number: o.lead.lead_number })}
            </Link>
          )}
        </DetailSide>
      </DetailLayout>

      {sheet === "delivery" && (
        <Modal title={t("sheetDelivery")} onClose={() => setSheet(null)}>
          <NewDeliveryForm order={o} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {(sheet === "payment" || sheet === "refund") && (
        <Modal title={sheet === "refund" ? t("sheetRefund") : t("sheetPayment")} onClose={() => setSheet(null)}>
          <RecordPaymentForm order={o} refund={sheet === "refund"} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {sheet && typeof sheet === "object" && (
        <Modal title={t("sheetVoid")} onClose={() => setSheet(null)}>
          <VoidPaymentForm payment={sheet.void} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {asking?.kind === "status" && (
        <ReasonDialog
          title={`${labels.statusAction(asking.status)}?`}
          confirmLabel={labels.statusAction(asking.status)}
          busy={move.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(reason) => move.mutate({ status: asking.status, reason })}
        />
      )}
      {asking?.kind === "invoice" && (
        <ReasonDialog
          title={t("cancelInvoiceTitle")}
          confirmLabel={t("cancelInvoice")}
          busy={cancelInvoice.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(reason) => cancelInvoice.mutate({ invoiceId: asking.invoiceId, reason })}
        />
      )}
    </PageFrame>
  );
}

