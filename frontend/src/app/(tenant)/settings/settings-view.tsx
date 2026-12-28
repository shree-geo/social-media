"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { Checkbox, SelectField } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { ApiError, api } from "@/lib/api";

import { BusinessDetailsForm } from "./business-details-form";

type BusinessSettings = {
  orders_need_lead: boolean;
  followup_lead_days: number | null;
  followup_payment_days: number | null;
  followup_delivery_days: number | null;
};

type RuleKey = "followup_lead_days" | "followup_payment_days" | "followup_delivery_days";

const DAY_CHOICES = [1, 2, 3, 5, 7, 10, 14, 30];

const RULES: { key: RuleKey; text: "rule_lead" | "rule_payment" | "rule_delivery"; fallback: number }[] = [
  { key: "followup_lead_days", text: "rule_lead", fallback: 2 },
  { key: "followup_payment_days", text: "rule_payment", fallback: 3 },
  { key: "followup_delivery_days", text: "rule_delivery", fallback: 1 },
];

/** Business rules an owner or admin can change. */
export function SettingsView() {
  const t = useTranslations("Settings");
  const me = useMe();
  const queryClient = useQueryClient();
  const allowed = me.data?.permissions.includes("settings.manage") ?? false;
  const settings = useQuery({
    queryKey: ["business-settings"],
    queryFn: () => api<BusinessSettings>("tenant", "GET", "/api/v1/settings"),
    enabled: allowed,
  });
  const save = useMutation({
    mutationFn: (patch: Partial<BusinessSettings>) => api<BusinessSettings>("tenant", "PATCH", "/api/v1/settings", patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(["business-settings"], updated);
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  if (me.data && !allowed) {
    return (
      <PageFrame width="narrow">
        <EmptyState icon={Lock} title={t("onlyOwner")} />
      </PageFrame>
    );
  }
  return (
    <PageFrame width="narrow">
      <PageHeader title={t("title")} description={t("description")} />
      <div className="space-y-6">
      <BusinessDetailsForm />
      {!settings.data ? (
        settings.isError ? <Alert tone="error">{t("loadFailed")}</Alert> : <Spinner />
      ) : (
        <Panel title={t("ordersPanel")}>
          <Checkbox
            label={t("needLead")}
            hint={t("needLeadHint")}
            checked={settings.data.orders_need_lead}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ orders_need_lead: e.target.checked })}
          />
          {save.isError && (
            <Alert tone="error">{save.error instanceof ApiError ? save.error.message : t("saveFailed")}</Alert>
          )}
        </Panel>
      )}
      {settings.data && (
        <Panel
          title={t("followupTitle")}
          description={t("followupDesc")}
        >
          {RULES.map((rule) => {
            const days = settings.data[rule.key];
            return (
              <div key={rule.key} className="space-y-3">
                <Checkbox
                  label={t(rule.text)}
                  hint={t(`${rule.text}_hint`)}
                  checked={days !== null}
                  disabled={save.isPending}
                  onChange={(e) => save.mutate({ [rule.key]: e.target.checked ? rule.fallback : null })}
                />
                {days !== null && (
                  <SelectField
                    label={t("afterDays")}
                    value={days}
                    disabled={save.isPending}
                    onChange={(e) => save.mutate({ [rule.key]: Number(e.target.value) })}
                  >
                    {(DAY_CHOICES.includes(days) ? DAY_CHOICES : [...DAY_CHOICES, days].sort((a, b) => a - b)).map((d) => (
                      <option key={d} value={d}>
                        {t("days", { count: d })}
                      </option>
                    ))}
                  </SelectField>
                )}
              </div>
            );
          })}
        </Panel>
      )}
      </div>
    </PageFrame>
  );
}
