"use client";

/**
 * Delivery and payment pieces shared by the order screen and the Deliveries page.
 * Everything here records facts by hand: no courier or payment gateway is called.
 */

import { useMutation, useQuery } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";

import { Button, Chip } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Field, SelectField, TextArea } from "@/components/molecules/form-fields";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { formatPhone } from "@/lib/inbox";
import {
  DELIVERY_NEEDS_NOTE,
  formatMoney,
  type Delivery,
  type Order,
  type Payment,
} from "@/lib/sales";

/** Server messages stay as sent; our own fallback follows the screen language. */
function useErrorText() {
  const t = useTranslations("Fulfilment");
  return (err: unknown) => (err instanceof ApiError ? err.message : t("failed"));
}

/* Deliveries ---------------------------------------------------------------------------- */

type Staff = { user_id: string; full_name: string; roles: string[] };

export function NewDeliveryForm({ order, onSaved, onCancel }: { order: Order; onSaved: () => void; onCancel: () => void }) {
  const t = useTranslations("Fulfilment");
  const labels = useLabels();
  const errorText = useErrorText();
  const [method, setMethod] = useState("own_staff");
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [assignee, setAssignee] = useState("");
  const [date, setDate] = useState("");
  const [cod, setCod] = useState(order.totals.amount_due);
  const staff = useQuery({
    queryKey: ["delivery-staff"],
    queryFn: () => api<Staff[]>("tenant", "GET", "/api/v1/deliveries/staff"),
    enabled: method === "own_staff",
  });
  const save = useMutation({
    mutationFn: () =>
      api("tenant", "POST", `/api/v1/orders/${order.id}/deliveries`, {
        method,
        courier_name: method === "courier" ? courier : null,
        tracking_reference: tracking || null,
        assigned_to: method === "own_staff" && assignee ? assignee : null,
        scheduled_date: date || null,
        cod_amount: cod || "0",
      }),
    onSuccess: onSaved,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={submit} noValidate>
      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
      <fieldset className="mb-5">
        <legend className="mb-1.5 text-sm font-medium text-ink">{t("whoDelivers")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {["own_staff", "courier", "customer_pickup"].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={method === value}
              onClick={() => setMethod(value)}
              className={cx(
                "min-h-11 rounded-control border px-2 text-sm font-medium",
                method === value ? "border-primary bg-primary-soft text-primary" : "border-line-strong text-ink-muted hover:bg-sunken",
              )}
            >
              {labels.deliveryMethod(value)}
            </button>
          ))}
        </div>
      </fieldset>
      {method === "own_staff" && (
        <SelectField label={t("assignTo")} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">{t("decideLater")}</option>
          {staff.data?.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.full_name}
            </option>
          ))}
        </SelectField>
      )}
      {method === "courier" && (
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label={t("courier")} value={courier} onChange={(e) => setCourier(e.target.value)} placeholder={t("courierPlaceholder")} />
          <Field label={t("trackingNumber")} value={tracking} onChange={(e) => setTracking(e.target.value)} />
        </div>
      )}
      <div className="grid gap-x-3 sm:grid-cols-2">
        {method !== "customer_pickup" && <Field label={t("deliveryDate")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
        <Field
          label={method === "customer_pickup" ? t("cashPickup") : t("cashCod")}
          inputMode="decimal"
          value={cod}
          onChange={(e) => setCod(e.target.value)}
          hint={t("stillDue", { amount: formatMoney(order.totals.amount_due, order.currency) })}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={save.isPending} disabled={method === "courier" && !courier.trim()}>
          {t("saveDelivery")}
        </Button>
      </div>
    </form>
  );
}

/** Status buttons for one delivery; asks for a note or the cash collected where needed. */
export function DeliveryActions({ delivery, canRecordCash, onChanged }: { delivery: Delivery; canRecordCash: boolean; onChanged: () => void }) {
  const t = useTranslations("Fulfilment");
  const labels = useLabels();
  const errorText = useErrorText();
  const [asking, setAsking] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [cash, setCash] = useState("");
  const move = useMutation({
    mutationFn: (v: { status: string; note?: string; cod_collected?: string }) => api("tenant", "POST", `/api/v1/deliveries/${delivery.id}/status`, v),
    onSuccess: () => {
      setAsking(null);
      onChanged();
    },
  });
  const collect = canRecordCash && Number(delivery.cod_amount) > 0;

  function choose(status: string) {
    if (DELIVERY_NEEDS_NOTE.has(status) || (status === "DELIVERED" && collect)) {
      move.reset();
      setNote("");
      setCash(delivery.cod_amount);
      setAsking(status);
    } else {
      move.mutate({ status });
    }
  }

  function confirm(event: FormEvent) {
    event.preventDefault();
    if (!asking) return;
    move.mutate({
      status: asking,
      note: note.trim() || undefined,
      cod_collected: asking === "DELIVERED" && Number(cash) > 0 ? cash : undefined,
    });
  }

  const forward = delivery.allowed_next.filter((s) => !DELIVERY_NEEDS_NOTE.has(s));
  const stops = delivery.allowed_next.filter((s) => DELIVERY_NEEDS_NOTE.has(s));
  if (delivery.allowed_next.length === 0) return null;

  return (
    <>
      {move.isError && !asking && <Alert tone="error">{errorText(move.error)}</Alert>}
      <div className="flex flex-wrap gap-2">
        {forward.map((s) => (
          <Button key={s} size="sm" loading={move.isPending && move.variables?.status === s} onClick={() => choose(s)}>
            {labels.deliveryAction(s)}
          </Button>
        ))}
        {stops.map((s) => (
          <Button key={s} size="sm" variant="secondary" onClick={() => choose(s)}>
            {labels.deliveryAction(s)}
          </Button>
        ))}
      </div>
      {asking && (
        <Modal title={asking === "DELIVERED" ? t("delivered") : `${labels.deliveryAction(asking)}?`} onClose={() => setAsking(null)}>
          <form onSubmit={confirm} noValidate>
            {move.isError && <Alert tone="error">{errorText(move.error)}</Alert>}
            {asking === "DELIVERED" ? (
              <Field
                label={t("cashCollected")}
                inputMode="decimal"
                autoFocus
                value={cash}
                onChange={(e) => setCash(e.target.value)}
                hint={t("cashHint", { amount: formatMoney(delivery.cod_amount, delivery.order.currency) })}
              />
            ) : (
              <TextArea
                label={t("whatHappened")}
                autoFocus
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={asking === "FAILED" ? t("failedPlaceholder") : t("otherPlaceholder")}
              />
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setAsking(null)}>
                {t("back")}
              </Button>
              <Button
                type="submit"
                variant={asking === "DELIVERED" ? "primary" : "danger"}
                loading={move.isPending}
                disabled={asking !== "DELIVERED" && note.trim().length < 3}
              >
                {asking === "DELIVERED" ? t("save") : labels.deliveryAction(asking)}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function ContactLine({ delivery }: { delivery: Delivery }) {
  if (!delivery.contact_phone) return null;
  return (
    <a href={`tel:${delivery.contact_phone}`} className="tabular inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <Phone className="size-4" aria-hidden />
      {formatPhone(delivery.contact_phone)}
    </a>
  );
}

/* Payments ------------------------------------------------------------------------------ */

const QUICK_METHODS = ["cash", "esewa", "khalti", "fonepay", "bank_transfer"];

export function RecordPaymentForm({ order, refund = false, onSaved, onCancel }: { order: Order; refund?: boolean; onSaved: () => void; onCancel: () => void }) {
  const t = useTranslations("Fulfilment");
  const labels = useLabels();
  const errorText = useErrorText();
  const key = useRef(crypto.randomUUID());
  const [amount, setAmount] = useState(refund ? order.totals.amount_paid : order.totals.amount_due);
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api(
        "tenant",
        "POST",
        `/api/v1/orders/${order.id}/payments`,
        {
          type: refund ? "refund" : "payment",
          amount,
          method,
          reference: reference.trim() || null,
          // A past date is recorded at noon Nepal time; no date means "now".
          paid_at: date ? `${date}T12:00:00+05:45` : null,
          notes: notes.trim() || null,
        },
        { "Idempotency-Key": key.current },
      ),
    onSuccess: onSaved,
  });
  const needsReference = !["cash", "cod", "other"].includes(method);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      noValidate
    >
      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
      <Field
        label={refund ? t("amountReturned") : t("amountReceived")}
        inputMode="decimal"
        autoFocus
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        hint={refund ? t("paidSoFar", { amount: formatMoney(order.totals.amount_paid, order.currency) }) : t("stillDue", { amount: formatMoney(order.totals.amount_due, order.currency) })}
      />
      <fieldset className="mb-5">
        <legend className="mb-1.5 text-sm font-medium text-ink">{t("how")}</legend>
        <div className="flex flex-wrap gap-2">
          {[...QUICK_METHODS, "cheque", "other"].map((m) => (
            <Chip key={m} selected={method === m} onClick={() => setMethod(m)}>
              {labels.paymentMethod(m)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field
          label={needsReference ? t("transactionId") : t("referenceOptional")}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          hint={needsReference ? t("transactionHint") : undefined}
        />
        <Field label={t("dateIfNotToday")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <Field label={t("noteOptional")} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant={refund ? "danger" : "primary"} loading={save.isPending} disabled={!(Number(amount) > 0)}>
          {refund ? t("recordRefund") : t("recordPayment")}
        </Button>
      </div>
    </form>
  );
}

export function VoidPaymentForm({ payment, onSaved, onCancel }: { payment: Payment; onSaved: () => void; onCancel: () => void }) {
  const t = useTranslations("Fulfilment");
  const labels = useLabels();
  const errorText = useErrorText();
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => api("tenant", "POST", `/api/v1/payments/${payment.id}/void`, { reason: reason.trim() }),
    onSuccess: onSaved,
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      noValidate
    >
      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
      <p className="mb-4 text-sm text-ink-muted">
        {t("voidSummary", { number: payment.payment_number, amount: formatMoney(payment.amount, payment.currency), method: labels.paymentMethod(payment.method) })}
      </p>
      <TextArea label={t("reason")} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("voidPlaceholder")} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("keepIt")}
        </Button>
        <Button type="submit" variant="danger" loading={save.isPending} disabled={reason.trim().length < 3}>
          {t("voidPayment")}
        </Button>
      </div>
    </form>
  );
}
