"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileText, MessageCircle, Plus, ReceiptText, Truck, Undo2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button, buttonClass } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { ContactLine, DeliveryActions, NewDeliveryForm, RecordPaymentForm, VoidPaymentForm } from "@/components/fulfilment";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import { bsDate, bsDay, shortDay } from "@/lib/dates";
import { addressText, DELIVERY_METHOD_LABEL, DELIVERY_STATUS_LABEL, DELIVERY_TONE, formatMoney, LEAD_LABEL, NEEDS_REASON, type Order, type Payment, PAYMENT_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_TONE, SOURCE_LABEL, STATUS_ACTION, STATUS_LABEL, STATUS_TONE } from "@/lib/sales";

import { MoreMenu } from "./_components/more-menu";
import { OrderHistory } from "./_components/order-history";
import { OrderItems } from "./_components/order-items";
import { Progress, STEP_RANK } from "./_components/progress";
import { ReasonDialog } from "./_components/reason-dialog";
import { SideBox } from "./_components/side-box";

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ kind: "status"; status: string } | { kind: "invoice"; invoiceId: string } | null>(null);
  const [sheet, setSheet] = useState<"delivery" | "payment" | "refund" | { void: Payment } | null>(null);
  const can = (p: string) => me.data?.permissions.includes(p) ?? false;

  const order = useQuery({ queryKey: ["order", id], queryFn: () => api<Order>("tenant", "GET", `/api/v1/orders/${id}`) });

  const onError = (err: unknown) => setError(err instanceof ApiError ? err.message : "That didn't work. Check your connection and try again.");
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
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8">
        <Alert tone="error">We couldn&apos;t open this order.</Alert>
      </main>
    );
  }

  const o = order.data;
  const t = o.totals;
  const forward = o.allowed_next.filter((s) => !NEEDS_REASON.has(s));
  // A delivered order is returned from its delivery card, which keeps both records in step.
  const delivered = o.deliveries.some((d) => d.status === "DELIVERED");
  const stops = o.allowed_next.filter((s) => NEEDS_REASON.has(s) && !(s === "RETURNED" && delivered));
  const liveInvoice = o.invoices.find((v) => v.status === "ISSUED");
  const canInvoice = can("invoice.write") && !liveInvoice && !["NEW", "CANCELLED", "REJECTED"].includes(o.status);
  const openDelivery = o.deliveries.find((d) => !["DELIVERED", "FAILED", "RETURNED", "CANCELLED"].includes(d.status));
  const address = o.delivery_address ? Object.values(o.delivery_address).filter(Boolean).join(", ") : null;
  const due = Number(t.amount_due);
  const paid = Number(t.amount_paid);
  const total = Number(t.grand_total);
  const stopped = ["CANCELLED", "REJECTED", "RETURNED"].includes(o.status);
  const canSendDelivery =
    can("delivery.write") && !openDelivery && ["CONFIRMED", "PROCESSING", "READY_FOR_DELIVERY"].includes(o.status);
  const canRecordPayment = can("payment.write") && due > 0 && !["CANCELLED", "REJECTED"].includes(o.status);

  // One primary action: the next step in the flow. Everything else goes under "More".
  const ranked = [...forward].sort((x, y) => STEP_RANK[x] - STEP_RANK[y]);
  const primary: { label: string; icon?: typeof Truck; run: () => void; busy?: boolean } | null = !can("order.write")
    ? canSendDelivery
      ? { label: "Send for delivery", icon: Truck, run: () => setSheet("delivery") }
      : null
    : o.status === "READY_FOR_DELIVERY" && canSendDelivery
      ? { label: "Send for delivery", icon: Truck, run: () => setSheet("delivery") }
      : ranked[0]
        ? {
            label: STATUS_ACTION[ranked[0]] ?? STATUS_LABEL[ranked[0]],
            run: () => move.mutate({ status: ranked[0] }),
            busy: move.isPending && move.variables?.status === ranked[0],
          }
        : canSendDelivery
          ? { label: "Send for delivery", icon: Truck, run: () => setSheet("delivery") }
          : null;
  const moreActions = [
    ...(can("order.write") ? ranked.filter((s) => primary?.label !== (STATUS_ACTION[s] ?? STATUS_LABEL[s])) : []).map((s) => ({
      key: s,
      label: STATUS_ACTION[s] ?? STATUS_LABEL[s],
      danger: false,
      run: () => move.mutate({ status: s }),
    })),
    ...(canSendDelivery && primary?.label !== "Send for delivery"
      ? [{ key: "delivery", label: "Send for delivery", danger: false, run: () => setSheet("delivery") }]
      : []),
    ...(can("order.write") ? stops : []).map((s) => ({
      key: s,
      label: STATUS_ACTION[s] ?? STATUS_LABEL[s],
      danger: true,
      run: () => setAsking({ kind: "status", status: s }),
    })),
  ];
  const placedAt = o.history[0]?.at;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Orders
      </Link>

      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-display tabular text-2xl font-semibold text-ink sm:text-title">{o.order_number}</h1>
            <Pill tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status] ?? o.status}</Pill>
          </div>
          <p className="mt-1 text-ink-muted">
            <Link href={`/customers/${o.customer.id}`} className="font-medium text-ink hover:underline">
              {o.customer.display_name}
            </Link>
            , {SOURCE_LABEL[o.source_channel] ?? o.source_channel}
            {placedAt && <>. Ordered {shortDay(placedAt)}</>}
            {o.lead_source && <>. Found you via {LEAD_LABEL[o.lead_source] ?? o.lead_source}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {o.source_conversation_id && (
            <Link
              href={`/inbox/${o.source_conversation_id}`}
              className={buttonClass("secondary")}
            >
              <MessageCircle className="size-4" aria-hidden />
              Open chat
            </Link>
          )}
          {moreActions.length > 0 && <MoreMenu actions={moreActions} />}
          {primary && (
            <Button icon={primary.icon} loading={primary.busy} onClick={primary.run} className="max-sm:order-first max-sm:w-full">
              {primary.label}
            </Button>
          )}
        </div>
      </header>

      {error && <Alert tone="error">{error}</Alert>}

      <Progress order={o} />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6">
          <OrderItems order={o} />

          {o.notes && (
            <Panel title="Notes">
              <p className="whitespace-pre-wrap text-sm text-ink-muted">{o.notes}</p>
            </Panel>
          )}

          <OrderHistory order={o} />
        </div>

        <div className="grid min-w-0 gap-4">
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
                    Payment
                  </h2>
                  <Pill tone={PAYMENT_TONE[t.payment_status] ?? "new"}>{PAYMENT_LABEL[t.payment_status] ?? t.payment_status}</Pill>
                </div>
                <p className="figure text-2xl text-ink">
                  {due > 0 ? `${formatMoney(due, t.currency)} due` : paid > 0 ? "Paid in full" : formatMoney(total, t.currency)}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
                  <div className="h-full rounded-full bg-stage-done" style={{ width: `${total > 0 ? Math.min(100, (paid / total) * 100) : 0}%` }} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
                  <span>{paid > 0 ? `${formatMoney(paid, t.currency)} received of ${formatMoney(total, t.currency)}` : "Nothing received yet"}</span>
                  <span className="flex gap-1">
                    {can("payment.write") && paid > 0 && (
                      <Button size="sm" variant="quiet" icon={Undo2} onClick={() => setSheet("refund")}>
                        Refund
                      </Button>
                    )}
                    {canRecordPayment && (
                      <Button size="sm" variant="secondary" icon={Plus} onClick={() => setSheet("payment")}>
                        Record payment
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
                            {p.type === "refund" ? "refunded" : "by"} {PAYMENT_METHOD_LABEL[p.method] ?? p.method}
                          </span>
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {[p.payment_number, shortDay(p.paid_at), p.reference && `Ref ${p.reference}`, p.recorded_by?.name].filter(Boolean).join(". ")}
                        </p>
                        {p.status === "voided" && <p className="text-xs text-danger">Voided: {p.void_reason}</p>}
                      </div>
                      {p.status === "recorded" && can("payment.write") && (
                        <Button size="sm" variant="ghost" onClick={() => setSheet({ void: p })}>
                          Void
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
              title="Delivery"
              action={
                canSendDelivery &&
                primary?.label !== "Send for delivery" && (
                  <Button size="sm" variant="quiet" icon={Truck} onClick={() => setSheet("delivery")}>
                    Send
                  </Button>
                )
              }
            >
              {o.deliveries.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  {address ? `To: ${address}` : "No address yet. Ask the customer in the chat, or add it when you send the delivery."}
                  {o.status === "NEW" && " Confirm the order to send it for delivery."}
                </p>
              ) : (
                <ul className="-mx-5 -mb-4 divide-y divide-line border-t border-line">
                  {o.deliveries.map((d) => (
                    <li key={d.id} className="grid gap-2 px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular font-medium text-ink">{d.delivery_number}</span>
                        <Pill tone={DELIVERY_TONE[d.status]}>{DELIVERY_STATUS_LABEL[d.status] ?? d.status}</Pill>
                      </div>
                      <p className="text-sm text-ink-muted">
                        {[
                          d.method === "courier" ? d.courier_name : DELIVERY_METHOD_LABEL[d.method],
                          d.assigned_to?.name,
                          d.scheduled_date && bsDay(d.scheduled_date),
                        ]
                          .filter(Boolean)
                          .join(". ")}
                      </p>
                      <p className="text-sm text-ink-muted">
                        {addressText(d.delivery_address) || "No address"}
                        {Number(d.cod_amount) > 0 && d.allowed_next.some((n) => n === "DELIVERED") && (
                          <span className="tabular font-medium text-attention-ink"> Collect {formatMoney(d.cod_amount, d.order.currency)}</span>
                        )}
                        {d.tracking_reference && `. Tracking ${d.tracking_reference}`}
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
            title="Invoice"
            action={
              canInvoice && (
                <Button size="sm" variant="quiet" icon={ReceiptText} loading={issue.isPending} onClick={() => issue.mutate()}>
                  Make invoice
                </Button>
              )
            }
          >
            {o.invoices.length === 0 ? (
              <p className="text-sm text-ink-muted">
                {o.status === "NEW"
                  ? "Confirm the order first, then you can make its invoice."
                  : "No invoice yet. It's numbered for the current fiscal year when you make it."}
              </p>
            ) : (
              <ul className="-mx-5 -mb-4 divide-y divide-line border-t border-line">
                {o.invoices.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className={cx("tabular font-medium", v.status === "CANCELLED" ? "text-ink-subtle line-through" : "text-ink")}>
                        {v.invoice_number ?? "Draft"}
                      </p>
                      <p className="text-xs text-ink-subtle">
                        {v.status === "CANCELLED" ? "Cancelled" : `Issued ${v.issue_date ? bsDate(v.issue_date) : ""}`}.{" "}
                        {formatMoney(v.grand_total, t.currency)}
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
                        PDF
                      </a>
                      {v.status === "ISSUED" && can("invoice.write") && (
                        <Button size="sm" variant="ghost" onClick={() => setAsking({ kind: "invoice", invoiceId: v.id })}>
                          Cancel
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
              From lead {o.lead.lead_number}
            </Link>
          )}
        </div>
      </div>

      {sheet === "delivery" && (
        <Modal title="Send for delivery" onClose={() => setSheet(null)}>
          <NewDeliveryForm order={o} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {(sheet === "payment" || sheet === "refund") && (
        <Modal title={sheet === "refund" ? "Record a refund" : "Record a payment"} onClose={() => setSheet(null)}>
          <RecordPaymentForm order={o} refund={sheet === "refund"} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {sheet && typeof sheet === "object" && (
        <Modal title="Void this payment?" onClose={() => setSheet(null)}>
          <VoidPaymentForm payment={sheet.void} onSaved={() => (setSheet(null), refresh())} onCancel={() => setSheet(null)} />
        </Modal>
      )}
      {asking?.kind === "status" && (
        <ReasonDialog
          title={`${STATUS_ACTION[asking.status]}?`}
          confirmLabel={STATUS_ACTION[asking.status] ?? "Confirm"}
          busy={move.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(reason) => move.mutate({ status: asking.status, reason })}
        />
      )}
      {asking?.kind === "invoice" && (
        <ReasonDialog
          title="Cancel this invoice?"
          confirmLabel="Cancel invoice"
          busy={cancelInvoice.isPending}
          onClose={() => setAsking(null)}
          onSubmit={(reason) => cancelInvoice.mutate({ invoiceId: asking.invoiceId, reason })}
        />
      )}
    </main>
  );
}

