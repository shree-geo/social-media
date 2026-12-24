"use client";

import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Field, SelectField, TextArea } from "@/components/molecules/form-fields";
import { addDays, addMonths, errorText, periodEnd, showDay, todayDay } from "@/lib/admin-subscription";
import { api } from "@/lib/api";
import { CYCLE_LABEL, SUBSCRIPTION_PAYMENT_METHODS, type SubscriptionDetail } from "@/lib/platform";

export type DialogProps = { sub: SubscriptionDetail; onClose: () => void; onDone: (message: string) => void };

export function DialogActions({ onClose, loading, label, variant = "primary" }: { onClose: () => void; loading: boolean; label: string; variant?: "primary" | "danger" }) {
  return (
    <div className="mt-2 flex justify-end gap-3">
      <Button type="button" variant="ghost" onClick={onClose}>
        Close
      </Button>
      <Button type="submit" variant={variant} loading={loading}>
        {label}
      </Button>
    </div>
  );
}

export function RenewDialog({ sub, onClose, onDone }: DialogProps) {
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
    onSuccess: () => onDone(`Payment recorded. Paid until ${showDay(end)}.`),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (Number(amount) > 0) save.mutate();
  };

  return (
    <Modal title="Record payment and renew" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 rounded-control bg-sunken px-3 py-2 text-sm text-ink">
          Adds one {CYCLE_LABEL[sub.billing_cycle]?.toLowerCase() ?? sub.billing_cycle} period: <strong>{showDay(start)}</strong> to{" "}
          <strong>{showDay(end)}</strong>.{" "}
          <span className="text-ink-muted">To change the package or schedule first, use Change package.</span>
        </p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field
            label={`Amount (${sub.currency})`}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={Number(amount) > 0 ? undefined : "Enter the amount you received"}
          />
          <SelectField label="Paid by" value={method} onChange={(e) => setMethod(e.target.value)}>
            {SUBSCRIPTION_PAYMENT_METHODS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <Field label="Paid on" type="date" value={paidOn} max={todayDay()} onChange={(e) => setPaidOn(e.target.value)} />
          <Field label="Reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <TextArea label="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label="Record payment" />
      </form>
    </Modal>
  );
}

export function ExpiryDialog({ sub, onClose, onDone }: DialogProps) {
  // Extending an already-lapsed subscription counts from today, not from the old expiry.
  const base = sub.days_remaining < 0 ? todayDay() : sub.expiry_date;
  const [expiry, setExpiry] = useState(addDays(base, 7));
  const [reason, setReason] = useState("");
  const quick = (
    [
      ["+7 days", addDays(base, 7)],
      ["+15 days", addDays(base, 15)],
      ["+1 month", addMonths(base, 1)],
      ["+3 months", addMonths(base, 3)],
      ["+1 year", addMonths(base, 12)],
    ] as [string, string][]
  ).filter(([, value], i, all) => all.findIndex(([, v]) => v === value) === i);
  const save = useMutation({
    mutationFn: () =>
      api("platform", "PATCH", `/api/v1/platform/subscriptions/${sub.id}`, { expiry_date: expiry, reason: reason || null }),
    onSuccess: () => onDone(`Expiry moved to ${showDay(expiry)}.`),
  });
  const tooEarly = expiry < sub.start_date;

  return (
    <Modal title="Extend or change the expiry date" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (expiry && !tooEarly) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 text-sm text-ink-muted">
          Gives extra time without recording a payment, for example a goodwill extension or while you wait for their transfer. It currently ends{" "}
          {showDay(sub.expiry_date)}.
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          {quick.map(([label, value]) => (
            <Button key={label} type="button" size="sm" variant={expiry === value ? "primary" : "secondary"} onClick={() => setExpiry(value)}>
              {label}
            </Button>
          ))}
        </div>
        <Field
          label="New expiry date"
          type="date"
          value={expiry}
          min={sub.start_date}
          onChange={(e) => setExpiry(e.target.value)}
          error={tooEarly ? "Can't be before the start date" : undefined}
        />
        <Field label="Reason (optional)" placeholder="e.g. Waiting for bank transfer" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label="Save new date" />
      </form>
    </Modal>
  );
}
