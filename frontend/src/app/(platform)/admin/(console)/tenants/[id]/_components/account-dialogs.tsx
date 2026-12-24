"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Field, SelectField } from "@/components/molecules/form-fields";
import { errorText, money, showDay } from "@/lib/admin-subscription";
import { api } from "@/lib/api";
import { CYCLE_LABEL, type Plan, type TenantDetail } from "@/lib/platform";

import { DialogActions, type DialogProps } from "./billing-dialogs";

export function PlanDialog({ sub, onClose, onDone }: DialogProps) {
  const plans = useQuery({
    queryKey: ["platform-plans"],
    queryFn: () => api<Plan[]>("platform", "GET", "/api/v1/platform/plans"),
  });
  const [planId, setPlanId] = useState(sub.plan_id);
  const [cycle, setCycle] = useState(sub.billing_cycle);
  const [grace, setGrace] = useState(String(sub.grace_period_days));
  const [discount, setDiscount] = useState(String(Number(sub.discount_amount)));
  const [reason, setReason] = useState("");
  const available = plans.data?.filter((p) => p.is_active || p.id === sub.plan_id) ?? [];
  const price = available.find((p) => p.id === planId)?.prices.find((p) => p.billing_cycle === cycle && p.is_active);
  const graceValid = /^\d+$/.test(grace) && Number(grace) <= 60;
  const discountValid = discount === "" || Number(discount) >= 0;

  const save = useMutation({
    mutationFn: () =>
      api("platform", "PATCH", `/api/v1/platform/subscriptions/${sub.id}`, {
        plan_id: planId,
        billing_cycle: cycle,
        grace_period_days: Number(grace),
        discount_amount: discount || "0",
        reason: reason || null,
      }),
    onSuccess: () => onDone("Package updated."),
  });

  return (
    <Modal title="Change package" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (price && graceValid && discountValid) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 text-sm text-ink-muted">
          Takes effect now; the paid-until date ({showDay(sub.expiry_date)}) stays the same. The new price applies from the next payment.
        </p>
        <SelectField label="Package" value={planId} onChange={(e) => setPlanId(e.target.value)}>
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.is_active ? "" : " (no longer offered)"}
            </option>
          ))}
        </SelectField>
        <SelectField label="Pays" value={cycle} onChange={(e) => setCycle(e.target.value)}>
          {Object.entries(CYCLE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <p className="tabular -mt-2 mb-5 rounded-control bg-sunken px-3 py-2 text-sm text-ink">
          {plans.isPending
            ? "Loading prices…"
            : price
              ? `${money(price.amount, price.currency)} ${CYCLE_LABEL[cycle]?.toLowerCase()}`
              : "This package has no price for that payment schedule. Pick another."}
        </p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field
            label="Grace period (days)"
            inputMode="numeric"
            value={grace}
            onChange={(e) => setGrace(e.target.value)}
            error={graceValid ? undefined : "0 to 60 days"}
          />
          <Field
            label={`Discount per period (${sub.currency})`}
            inputMode="decimal"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            error={discountValid ? undefined : "Enter 0 or more"}
          />
        </div>
        <Field label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label="Save package" />
      </form>
    </Modal>
  );
}

export function StatusDialog({ action, sub, onClose, onDone }: DialogProps & { action: "suspend" | "cancel" }) {
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => api("platform", "POST", `/api/v1/platform/subscriptions/${sub.id}/status`, { action, reason: reason || null }),
    onSuccess: () => onDone(action === "suspend" ? "Subscription suspended." : "Subscription cancelled."),
  });
  return (
    <Modal title={action === "suspend" ? "Suspend this business?" : "Cancel the subscription?"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim()) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <Alert tone="warning">
          {action === "suspend"
            ? "Everyone at this business is blocked from the app until you reactivate. Their data is kept."
            : "This ends the subscription for good and blocks the app. It can't be undone from this screen; their data is kept."}
        </Alert>
        <Field label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} error={reason.trim() ? undefined : "Say why, for the history"} />
        <DialogActions onClose={onClose} loading={save.isPending} label={action === "suspend" ? "Suspend" : "Cancel subscription"} variant="danger" />
      </form>
    </Modal>
  );
}

export function BusinessDialog({ tenant, onClose, onDone }: { tenant: TenantDetail; onClose: () => void; onDone: (message: string) => void }) {
  const [values, setValues] = useState({
    business_name: tenant.business_name,
    legal_name: tenant.legal_name ?? "",
    phone: tenant.phone ?? "",
    email: tenant.email ?? "",
    tax_number: tenant.tax_number ?? "",
  });
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const emailValid = !values.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email);
  const save = useMutation({
    mutationFn: () =>
      api("platform", "PATCH", `/api/v1/platform/tenants/${tenant.tenant_id}`, {
        business_name: values.business_name.trim(),
        legal_name: values.legal_name.trim() || null,
        phone: values.phone.trim() || null,
        email: values.email.trim() || null,
        tax_number: values.tax_number.trim() || null,
      }),
    onSuccess: () => onDone("Business details saved."),
  });
  return (
    <Modal title="Edit business details" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (values.business_name.trim() && emailValid) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <Field
          label="Business name"
          value={values.business_name}
          onChange={set("business_name")}
          error={values.business_name.trim() ? undefined : "Enter the business name"}
        />
        <Field label="Registered name (optional)" value={values.legal_name} onChange={set("legal_name")} />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label="Phone" type="tel" value={values.phone} onChange={set("phone")} />
          <Field label="Email" type="email" value={values.email} onChange={set("email")} error={emailValid ? undefined : "Enter a valid email"} />
        </div>
        <Field label="PAN / VAT number" value={values.tax_number} onChange={set("tax_number")} />
        <DialogActions onClose={onClose} loading={save.isPending} label="Save" />
      </form>
    </Modal>
  );
}
