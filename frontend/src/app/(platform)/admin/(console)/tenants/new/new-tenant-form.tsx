"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { SetupLinkDetails } from "@/components/login-card";
import { Alert } from "@/components/molecules/alert";
import { Checkbox, Field, SelectField } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useDates } from "@/hooks/use-dates";
import { useHydrated } from "@/hooks/use-hydrated";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api } from "@/lib/api";
import { CYCLES, SUBSCRIPTION_PAYMENT_METHODS, type Plan, type TenantCreated } from "@/lib/platform";
import { formatMoney } from "@/lib/sales";

/** Today's date in the browser's own timezone, as YYYY-MM-DD for <input type="date">. */
function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

type SchemaWords = Record<"name" | "email" | "plan" | "start" | "ownerName" | "ownerEmail" | "amount", string>;

const makeSchema = (w: SchemaWords) =>
  z
  .object({
    business_name: z.string().min(1, w.name),
    legal_name: z.string().optional(),
    phone: z.string().optional(),
    email: z.union([z.email(w.email), z.literal("")]).optional(),
    tax_number: z.string().optional(),
    vat_registered: z.boolean(),
    numbering_period: z.enum(["ad_year", "np_fiscal_year"]),
    plan_id: z.string().min(1, w.plan),
    billing_cycle: z.enum(CYCLES),
    start_date: z.string().min(1, w.start),
    trial_days: z.string().optional(),
    owner_full_name: z.string().min(1, w.ownerName),
    owner_email: z.email(w.ownerEmail),
    owner_phone: z.string().optional(),
    send_owner_email: z.boolean(),
    record_payment: z.boolean(),
    payment_amount: z.string().optional(),
    payment_method: z.enum(SUBSCRIPTION_PAYMENT_METHODS),
    payment_reference: z.string().optional(),
  })
  .refine((v) => !v.record_payment || Number(v.payment_amount) > 0, {
    path: ["payment_amount"],
    message: w.amount,
  });

type FormValues = z.infer<ReturnType<typeof makeSchema>>;

function Step({ number, title, description, children }: { number: number; title: string; description: string; children: ReactNode }) {
  const t = useTranslations("AdminForms");
  return (
    <section className="grid gap-4 border-b border-line py-8 first:pt-0 last:border-b-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10">
      <div>
        <p className="tabular text-sm font-semibold text-primary">{t("step", { number })}</p>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

function LoginDetails({ created }: { created: TenantCreated }) {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const labels = useLabels();
  const login = created.owner_login;
  return (
    <PageFrame as="div" width="full">
      <PageHeader
        title={t("nt_ready", { name: created.business_name })}
        description={t("nt_readyDesc", { status: labels.subscriptionStatus(created.subscription.status).toLowerCase(), date: d.adDay(created.subscription.expiry_date) }) + (created.receipt_number ? t("nt_readyReceipt", { receipt: created.receipt_number }) : "")}
      />
      {login.setup_link ? (
        <section className="rounded-panel border border-primary bg-surface px-5 py-4">
          <h2 className="mb-1 text-base font-semibold text-ink">{t("nt_ownerLogin")}</h2>
          <p className="mb-3 text-sm text-ink-muted">{t("nt_shownOnce")}</p>
          <SetupLinkDetails login={login} />
        </section>
      ) : (
        <Alert tone="info" title={t("nt_hasLogin")}>
          {t("nt_hasLoginBody", { email: login.email, name: created.business_name })}
        </Alert>
      )}
    </PageFrame>
  );
}

export function NewTenantForm() {
  const t = useTranslations("AdminForms");
  const tAdmin = useTranslations("Admin");
  const tBiz = useTranslations("AdminBusiness");
  const labels = useLabels();
  const schema = useMemo(
    () =>
      makeSchema({ name: t("nt_nameErr"), email: t("nt_emailErr"), plan: t("nt_planErr"), start: t("nt_startErr"), ownerName: t("nt_ownerNameErr"), ownerEmail: t("nt_ownerEmailErr"), amount: t("nt_amountErr") }),
    [t],
  );
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<TenantCreated | null>(null);
  const plans = useQuery({
    queryKey: ["platform-plans"],
    queryFn: () => api<Plan[]>("platform", "GET", "/api/v1/platform/plans"),
  });
  const ready = useHydrated(); // pressed earlier, the browser itself would send the form, not our code
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      vat_registered: false,
      numbering_period: "ad_year",
      billing_cycle: "yearly",
      start_date: "", // filled in after load: this page is prerendered, so reading the clock here would freeze the build date
      record_payment: true,
      send_owner_email: true,
      payment_method: "esewa",
    },
  });
  const { errors, isSubmitting } = form.formState;
  useEffect(() => {
    if (!form.getValues("start_date")) form.setValue("start_date", localToday());
  }, [form]);
  const [planId, cycle, recordPayment] = useWatch({
    control: form.control,
    name: ["plan_id", "billing_cycle", "record_payment"],
  });
  const activePlans = plans.data?.filter((p) => p.is_active) ?? [];
  const price = activePlans.find((p) => p.id === planId)?.prices.find((p) => p.billing_cycle === cycle && p.is_active);

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const result = await api<TenantCreated>("platform", "POST", "/api/v1/platform/tenants", {
        business_name: v.business_name,
        legal_name: v.legal_name || null,
        phone: v.phone || null,
        email: v.email || null,
        tax_number: v.tax_number || null,
        vat_registered: v.vat_registered,
        numbering_period: v.numbering_period,
        plan_id: v.plan_id,
        billing_cycle: v.billing_cycle,
        start_date: v.start_date,
        trial_days: v.trial_days ? Number(v.trial_days) : null,
        owner_full_name: v.owner_full_name,
        owner_email: v.owner_email,
        owner_phone: v.owner_phone || null,
        send_owner_email: v.send_owner_email,
        initial_payment: v.record_payment
          ? {
              amount: v.payment_amount,
              payment_method: v.payment_method,
              paid_at: new Date().toISOString(),
              transaction_reference: v.payment_reference || null,
            }
          : null,
      });
      setCreated(result);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  if (created) return <LoginDetails created={created} />;

  return (
    <PageFrame as="div" width="full">
      <PageHeader breadcrumbs={[{ label: tAdmin("businesses"), href: "/admin/tenants" }, { label: t("nt_title") }]} title={t("nt_title")} description={t("nt_desc")} />
      {error && <Alert tone="error">{error}</Alert>}
      <form method="post" onSubmit={onSubmit} noValidate className="rounded-panel border border-line bg-surface px-5 py-8 sm:px-8">
        <Step number={1} title={t("nt_s1")} description={t("nt_s1d")}>
          <Field label={t("nt_businessName")} error={errors.business_name?.message} {...form.register("business_name")} />
          <Field label={t("nt_registered")} {...form.register("legal_name")} />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field label={t("nt_phone")} type="tel" placeholder="+977 98XXXXXXXX" {...form.register("phone")} />
            <Field label={t("nt_businessEmail")} type="email" error={errors.email?.message} {...form.register("email")} />
            <Field label={t("nt_tax")} {...form.register("tax_number")} />
            <SelectField label={t("nt_numberBy")} {...form.register("numbering_period")}>
              <option value="ad_year">{t("nt_calYear")}</option>
              <option value="np_fiscal_year">{t("nt_fiscalYear")}</option>
            </SelectField>
          </div>
          <Checkbox label={t("nt_vat")} hint={t("nt_vatHint")} {...form.register("vat_registered")} />
        </Step>

        <Step number={2} title={t("nt_s2")} description={t("nt_s2d")}>
          {plans.data && activePlans.length === 0 && (
            <Alert tone="warning">
              {t.rich("nt_noPlans", { link: (c) => <Link href="/admin/plans/new" className="font-medium underline">{c}</Link> })}
            </Alert>
          )}
          <div className="grid gap-x-4 sm:grid-cols-2">
            <SelectField label={t("nt_package")} error={errors.plan_id?.message} {...form.register("plan_id")}>
              <option value="">{t("nt_choosePackage")}</option>
              {activePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <SelectField label={t("nt_pays")} {...form.register("billing_cycle")}>
              {CYCLES.map((value) => (
                <option key={value} value={value}>
                  {labels.billingCycle(value)}
                </option>
              ))}
            </SelectField>
            <Field label={t("nt_starts")} type="date" error={errors.start_date?.message} {...form.register("start_date")} />
            <Field label={t("nt_trial")} type="number" min={1} max={90} inputMode="numeric" {...form.register("trial_days")} />
          </div>
          {planId && (
            <p className="tabular rounded-control bg-sunken px-3 py-2 text-sm text-ink">
              {price ? `${formatMoney(price.amount, price.currency)} ${labels.billingCycle(cycle)}` : t("nt_noPrice")}
            </p>
          )}
        </Step>

        <Step number={3} title={t("nt_s3")} description={t("nt_s3d")}>
          <Field label={t("nt_ownerName")} error={errors.owner_full_name?.message} {...form.register("owner_full_name")} />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field
              label={t("nt_ownerEmail")}
              type="email"
              autoComplete="off"
              error={errors.owner_email?.message}
              {...form.register("owner_email")}
            />
            <Field label={t("nt_mobile")} type="tel" placeholder="+977 98XXXXXXXX" {...form.register("owner_phone")} />
          </div>
          <Checkbox
            label={t("nt_emailLink")}
            hint={t("nt_emailLinkHint")}
            {...form.register("send_owner_email")}
          />
        </Step>

        <Step number={4} title={t("nt_s4")} description={t("nt_s4d")}>
          <Checkbox label={t("nt_received")} {...form.register("record_payment")} />
          {recordPayment && (
            <div className="grid gap-x-4 sm:grid-cols-3">
              <Field label={t("nt_amount")} inputMode="decimal" error={errors.payment_amount?.message} {...form.register("payment_amount")} />
              <SelectField label={t("nt_paidBy")} {...form.register("payment_method")}>
                {SUBSCRIPTION_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tBiz(`method_${m}`)}
                  </option>
                ))}
              </SelectField>
              <Field label={t("nt_reference")} {...form.register("payment_reference")} />
            </div>
          )}
        </Step>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
          <Link href="/admin/tenants" className="px-3 py-2 text-ink-muted hover:text-ink">
            {t("cancel")}
          </Link>
          <Button type="submit" disabled={!ready} loading={isSubmitting}>
            {t("nt_create")}
          </Button>
        </div>
      </form>
    </PageFrame>
  );
}
