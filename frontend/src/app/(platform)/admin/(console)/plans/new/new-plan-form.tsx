"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field, TextArea } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api } from "@/lib/api";
import { CYCLES, LIMIT_KEYS } from "@/lib/platform";

const makeSchema = (words: Record<"amount" | "count" | "name" | "code" | "prices", string>) =>
  z
    .object({
      name: z.string().trim().min(1, words.name),
      code: z.string().regex(/^PLAN_[A-Z0-9_]{2,40}$/, words.code),
      description: z.string().max(1000).optional(),
      prices: z.record(z.string(), z.string().regex(/^(\d+(\.\d{1,2})?)?$/, words.amount)),
      limits: z.record(z.string(), z.string().regex(/^\d*$/, words.count)),
    })
    .refine((v) => Object.values(v.prices).some(Boolean), { path: ["prices"], message: words.prices });
type Values = z.infer<ReturnType<typeof makeSchema>>;

/** "Business Plus" → "PLAN_BUSINESS_PLUS" (the code is permanent and used in reports). */
function codeFor(name: string): string {
  const slug = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return slug ? `PLAN_${slug}` : "";
}

function Step({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line py-8 first:pt-0 last:border-b-0 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10">
      <div>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export function NewPlanForm() {
  const t = useTranslations("AdminForms");
  const tAdmin = useTranslations("Admin");
  const labels = useLabels();
  const schema = useMemo(
    () => makeSchema({ amount: t("np_amountErr"), count: t("np_countErr"), name: t("np_nameErr"), code: t("np_codeErr"), prices: t("np_pricesErr") }),
    [t],
  );
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [codeEdited, setCodeEdited] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", code: "", description: "", prices: {}, limits: {} },
  });
  const { errors, isSubmitting } = form.formState;
  // The record's own error (from the refine), not one of its keys; hidden as soon as a price is typed.
  const prices = useWatch({ control: form.control, name: "prices" });
  const pricesError = Object.values(prices ?? {}).some(Boolean) ? undefined : (errors.prices as { message?: string } | undefined)?.message;

  const name = form.register("name");
  const code = form.register("code");

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      await api("platform", "POST", "/api/v1/platform/plans", {
        code: v.code,
        name: v.name.trim(),
        description: v.description?.trim() || null,
        prices: Object.entries(v.prices)
          .filter(([, value]) => value)
          .map(([billing_cycle, value]) => ({ billing_cycle, amount: value, currency: "NPR" })),
        features: Object.entries(v.limits)
          .filter(([, value]) => value)
          .map(([feature_key, value]) => ({ feature_key, limit_value: Number(value), enabled: true })),
      });
      await queryClient.invalidateQueries({ queryKey: ["platform-plans"] });
      router.push("/admin/plans");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  return (
    <PageFrame as="div" width="default">
      <PageHeader breadcrumbs={[{ label: tAdmin("packages"), href: "/admin/plans" }, { label: t("np_title") }]} title={t("np_title")} description={t("np_desc")} />
      {error && <Alert>{error}</Alert>}
      <form onSubmit={onSubmit} noValidate className="rounded-panel border border-line bg-surface px-5 py-8 sm:px-8">
        <Step title={t("np_s1")} description={t("np_s1d")}>
          <Field
            label={t("np_name")}
            placeholder={t("np_nameEg")}
            error={errors.name?.message}
            {...name}
            onChange={(e) => {
              void name.onChange(e);
              if (!codeEdited) form.setValue("code", codeFor(e.target.value), { shouldValidate: form.formState.isSubmitted });
            }}
          />
          <Field
            label={t("np_code")}
            hint={t("np_codeHint")}
            error={errors.code?.message}
            {...code}
            onChange={(e) => {
              setCodeEdited(true);
              e.target.value = e.target.value.toUpperCase();
              void code.onChange(e);
            }}
          />
          <TextArea label={t("np_description")} hint={t("np_descriptionHint")} {...form.register("description")} />
        </Step>

        <Step title={t("np_s2")} description={t("np_s2d")}>
          {pricesError && <Alert>{pricesError}</Alert>}
          <div className="grid gap-x-4 sm:grid-cols-2">
            {CYCLES.map((cycle) => (
              <Field
                key={cycle}
                label={t("np_priceFor", { cycle: labels.billingCycle(cycle) })}
                inputMode="decimal"
                error={errors.prices?.[cycle]?.message}
                {...form.register(`prices.${cycle}`)}
              />
            ))}
          </div>
        </Step>

        <Step title={t("np_s3")} description={t("np_s3d")}>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {LIMIT_KEYS.map((key) => (
              <Field
                key={key}
                label={labels.planLimit(key)}
                inputMode="numeric"
                placeholder={t("np_unlimited")}
                error={errors.limits?.[key]?.message}
                {...form.register(`limits.${key}`)}
              />
            ))}
          </div>
        </Step>

        <div className="flex justify-end pt-2">
          <Button type="submit" loading={isSubmitting}>
            {t("np_create")}
          </Button>
        </div>
      </form>
    </PageFrame>
  );
}
