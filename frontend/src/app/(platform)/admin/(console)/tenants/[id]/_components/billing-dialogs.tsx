"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Field, SelectField, TextArea } from "@/components/molecules/form-fields";
import { useAdminText } from "@/hooks/use-admin-text";
import { useLabels } from "@/hooks/use-labels";
import { addDays, addMonths, periodEnd, todayDay } from "@/lib/admin-subscription";
import { api } from "@/lib/api";
import { SUBSCRIPTION_PAYMENT_METHODS, type SubscriptionDetail } from "@/lib/platform";

export type DialogProps = { sub: SubscriptionDetail; onClose: () => void; onDone: (message: string) => void };

export function DialogActions({ onClose, loading, label, variant = "primary" }: { onClose: () => void; loading: boolean; label: string; variant?: "primary" | "danger" }) {
  const t = useTranslations("AdminBusiness");
  return (
    <div className="mt-2 flex justify-end gap-3">
      <Button type="button" variant="ghost" onClick={onClose}>
        {t("close")}
      </Button>
      <Button type="submit" variant={variant} loading={loading}>
        {label}
      </Button>
    </div>
  );
}

export function RenewDialog({ sub, onClose, onDone }: DialogProps) {
  const t = useTranslations("AdminBusiness");
  const labels = useLabels();
  const { day: showDay, errorText } = useAdminText();
  const due = Math.max(0, Number(sub.price_amount) - Number(sub.discount_amount));
  const [amount, setAmount] = useState(String(due));
  const [method, setMethod] = useState("esewa");
  const [paidOn, setPaidOn] = useState(todayDay());
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  // Same rule as the backend: an expired or trial subscription starts again today; otherwise it continues.
  const restart = sub.effective_status === "EXPIRED" || sub.effective_status === "TRIAL";
  const start = restart ? todayDay() : addDays(sub.expiry_date, 1);
  const end = periodEnd(start, sub.billing_cycle);

  const save = useMutation({
    mutationFn: () =>
      api("platform", "POST", `/api/v1/platform/subscriptions/${sub.id}/payments`, {
        amount,
        payment_method: method,
        // Midday local time so the receipt date stays on the chosen day in every timezone.
        paid_at: new Date(`${paidOn}T12:00:00`).toISOString(),
        transaction_reference: reference || null,
        notes: notes || null,
      }),
    onSuccess: () => onDone(t("paymentRecorded", { date: showDay(end) })),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (Number(amount) > 0) save.mutate();
  };

  return (
    <Modal title={t("dlgRenew")} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 rounded-control bg-sunken px-3 py-2 text-sm text-ink">
          {t.rich("addsPeriod", { cycle: labels.billingCycle(sub.billing_cycle), start: showDay(start), end: showDay(end), b: (c) => <strong>{c}</strong> })}{" "}
          <span className="text-ink-muted">{t("changeFirst")}</span>
        </p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field
            label={t("amountIn", { currency: sub.currency })}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={Number(amount) > 0 ? undefined : t("enterAmount")}
          />
          <SelectField label={t("paidBy")} value={method} onChange={(e) => setMethod(e.target.value)}>
            {SUBSCRIPTION_PAYMENT_METHODS.map((value) => (
              <option key={value} value={value}>
                {t(`method_${value}`)}
              </option>
            ))}
          </SelectField>
          <Field label={t("paidOnLabel")} type="date" value={paidOn} max={todayDay()} onChange={(e) => setPaidOn(e.target.value)} />
          <Field label={t("referenceOptional")} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <TextArea label={t("notesOptional")} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label={t("recordPayment")} />
      </form>
    </Modal>
  );
}

export function ExpiryDialog({ sub, onClose, onDone }: DialogProps) {
  const t = useTranslations("AdminBusiness");
  const { day: showDay, errorText } = useAdminText();
  // Extending an already-lapsed subscription counts from today, not from the old expiry.
  const base = sub.days_remaining < 0 ? todayDay() : sub.expiry_date;
  const [expiry, setExpiry] = useState(addDays(base, 7));
  const [reason, setReason] = useState("");
  const quick = (
    [
      [t("q_7d"), addDays(base, 7)],
      [t("q_15d"), addDays(base, 15)],
      [t("q_1m"), addMonths(base, 1)],
      [t("q_3m"), addMonths(base, 3)],
      [t("q_1y"), addMonths(base, 12)],
    ] as [string, string][]
  ).filter(([, value], i, all) => all.findIndex(([, v]) => v === value) === i);
  const save = useMutation({
    mutationFn: () =>
      api("platform", "PATCH", `/api/v1/platform/subscriptions/${sub.id}`, { expiry_date: expiry, reason: reason || null }),
    onSuccess: () => onDone(t("expiryMoved", { date: showDay(expiry) })),
  });
  const tooEarly = expiry < sub.start_date;

  return (
    <Modal title={t("dlgExpiry")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (expiry && !tooEarly) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 text-sm text-ink-muted">
          {t("expiryNote", { date: showDay(sub.expiry_date) })}
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {quick.map(([label, value]) => (
            <Button key={label} type="button" size="sm" variant={expiry === value ? "primary" : "secondary"} onClick={() => setExpiry(value)}>
              {label}
            </Button>
          ))}
        </div>
        <Field
          label={t("newExpiry")}
          type="date"
          value={expiry}
          min={sub.start_date}
          onChange={(e) => setExpiry(e.target.value)}
          error={tooEarly ? t("tooEarly") : undefined}
        />
        <Field label={t("reasonOptional")} placeholder={t("reasonExample")} value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label={t("saveDate")} />
      </form>
    </Modal>
  );
}
