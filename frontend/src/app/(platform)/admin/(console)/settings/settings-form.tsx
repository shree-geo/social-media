"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useToast } from "@/components/toast";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import type { SiteContact } from "@/lib/site-contact";

const makeSchema = (words: { phone: string; email: string }) =>
  z.object({
    support_phone: z.union([
      z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{6,30}$/, words.phone),
      z.literal(""),
    ]),
    support_email: z.union([z.email(words.email), z.literal("")]),
  });
type Values = z.infer<ReturnType<typeof makeSchema>>;

export function SettingsForm() {
  const t = useTranslations("Admin");
  const schema = useMemo(() => makeSchema({ phone: t("phoneError"), email: t("emailError") }), [t]);
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  const settings = useQuery({
    queryKey: ["platform-settings"],
    queryFn: () => api<SiteContact>("platform", "GET", "/api/v1/platform/settings"),
  });
  const canEdit = me.data?.role === "PLATFORM_SUPER_ADMIN";
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { support_phone: "", support_email: "" } });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    if (settings.data) form.reset({ support_phone: settings.data.support_phone ?? "", support_email: settings.data.support_email ?? "" });
  }, [settings.data, form]);

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const result = await api<SiteContact>("platform", "PATCH", "/api/v1/platform/settings", {
        support_phone: v.support_phone.trim() || null,
        support_email: v.support_email || null,
      });
      queryClient.setQueryData(["platform-settings"], result);
      void queryClient.invalidateQueries({ queryKey: ["site-contact"] });
      toast({ title: t("saved"), description: t("savedBody") });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  return (
    <PageFrame as="div" width="full">
      <PageHeader title={t("stTitle")} description={t("stDesc")} />
      {error && <Alert>{error}</Alert>}
      {me.data && !canEdit && <Alert tone="warning">{t("stOnlySuper")}</Alert>}
      <form method="post" onSubmit={onSubmit} noValidate className="rounded-panel border border-line bg-surface px-5 py-8 sm:px-8">
        <h2 className="text-lg font-semibold text-ink">{t("support")}</h2>
        <p className="mt-1 mb-6 text-sm text-ink-muted">
          {t("supportBody")}
        </p>
        <fieldset disabled={!canEdit} className="grid gap-x-4 sm:grid-cols-2">
          <Field
            label={t("supportPhone")}
            inputMode="tel"
            placeholder="+977 9851234567"
            error={errors.support_phone?.message}
            {...form.register("support_phone")}
          />
          <Field
            label={t("supportEmail")}
            type="email"
            placeholder="support@myleadtoday.cloud"
            error={errors.support_email?.message}
            {...form.register("support_email")}
          />
        </fieldset>
        {canEdit && (
          <div className="flex justify-end pt-2">
            <Button type="submit" loading={isSubmitting}>
              {t("save")}
            </Button>
          </div>
        )}
      </form>
    </PageFrame>
  );
}
