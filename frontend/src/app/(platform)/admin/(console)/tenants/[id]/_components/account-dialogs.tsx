"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { DialogActions } from "@/components/molecules/dialog-actions";
import { Field, SelectField } from "@/components/molecules/form-fields";
import { useAdminText } from "@/hooks/use-admin-text";
import { useLabels } from "@/hooks/use-labels";
import { money } from "@/lib/admin-subscription";
import { api } from "@/lib/api";
import { CYCLES, type Plan, type TenantDetail } from "@/lib/platform";

import { type DialogProps } from "./billing-dialogs";

export function PlanDialog({ sub, onClose, onDone }: DialogProps) {
  const t = useTranslations("AdminBusiness");
  const labels = useLabels();
  const { day: showDay, errorText } = useAdminText();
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
    onSuccess: () => onDone(t("packageUpdated")),
  });

  return (
    <Modal title={t("dlgPackage")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (price && graceValid && discountValid) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <p className="mb-4 text-sm text-ink-muted">
          {t("dlgPackageNote", { date: showDay(sub.expiry_date) })}
        </p>
        <SelectField label={t("package")} value={planId} onChange={(e) => setPlanId(e.target.value)}>
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.is_active ? "" : t("noLongerOffered")}
            </option>
          ))}
        </SelectField>
        <SelectField label={t("pays")} value={cycle} onChange={(e) => setCycle(e.target.value)}>
          {CYCLES.map((value) => (
            <option key={value} value={value}>
              {labels.billingCycle(value)}
            </option>
          ))}
        </SelectField>
        <p className="tabular -mt-2 mb-5 rounded-control bg-sunken px-3 py-2 text-sm text-ink">
          {plans.isPending
            ? t("loadingPrices")
            : price
              ? `${money(price.amount, price.currency)} ${labels.billingCycle(cycle)}`
              : t("noPrice")}
        </p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field
            label={t("graceDays")}
            inputMode="numeric"
            value={grace}
            onChange={(e) => setGrace(e.target.value)}
            error={graceValid ? undefined : t("graceRange")}
          />
          <Field
            label={t("discountPer", { currency: sub.currency })}
            inputMode="decimal"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            error={discountValid ? undefined : t("enter0")}
          />
        </div>
        <Field label={t("reasonOptional")} value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogActions onClose={onClose} loading={save.isPending} label={t("savePackage")} />
      </form>
    </Modal>
  );
}

export function StatusDialog({ action, sub, onClose, onDone }: DialogProps & { action: "suspend" | "cancel" }) {
  const t = useTranslations("AdminBusiness");
  const { errorText } = useAdminText();
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => api("platform", "POST", `/api/v1/platform/subscriptions/${sub.id}/status`, { action, reason: reason || null }),
    onSuccess: () => onDone(action === "suspend" ? t("suspended") : t("cancelled")),
  });
  return (
    <Modal title={action === "suspend" ? t("suspendQ") : t("cancelQ")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim()) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <Alert tone="warning">
          {action === "suspend" ? t("suspendWarn") : t("cancelWarn")}
        </Alert>
        <Field label={t("reason")} value={reason} onChange={(e) => setReason(e.target.value)} error={reason.trim() ? undefined : t("sayWhy")} />
        <DialogActions onClose={onClose} loading={save.isPending} label={action === "suspend" ? t("suspend") : t("cancelSub")} variant="danger" />
      </form>
    </Modal>
  );
}

export function BusinessDialog({ tenant, onClose, onDone }: { tenant: TenantDetail; onClose: () => void; onDone: (message: string) => void }) {
  const t = useTranslations("AdminBusiness");
  const { errorText } = useAdminText();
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
    onSuccess: () => onDone(t("saved")),
  });
  return (
    <Modal title={t("dlgBusiness")} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (values.business_name.trim() && emailValid) save.mutate();
        }}
        noValidate
      >
        {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
        <Field
          label={t("businessName")}
          value={values.business_name}
          onChange={set("business_name")}
          error={values.business_name.trim() ? undefined : t("enterName")}
        />
        <Field label={t("registeredOptional")} value={values.legal_name} onChange={set("legal_name")} />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label={t("phone")} type="tel" value={values.phone} onChange={set("phone")} />
          <Field label={t("email")} type="email" value={values.email} onChange={set("email")} error={emailValid ? undefined : t("validEmail")} />
        </div>
        <Field label={t("taxNumber")} value={values.tax_number} onChange={set("tax_number")} />
        <DialogActions onClose={onClose} loading={save.isPending} label={t("save")} />
      </form>
    </Modal>
  );
}
