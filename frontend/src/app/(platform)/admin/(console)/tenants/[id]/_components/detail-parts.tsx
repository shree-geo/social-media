"use client";

import { useTranslations } from "next-intl";
import { type ReactNode } from "react";

import { Alert } from "@/components/molecules/alert";
import { useAdminText } from "@/hooks/use-admin-text";
import { addDays } from "@/lib/admin-subscription";
import { type SubscriptionDetail } from "@/lib/platform";

export function Item({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

export function StatusAdvice({ sub }: { sub: SubscriptionDetail }) {
  const t = useTranslations("AdminBusiness");
  const { day } = useAdminText();
  switch (sub.effective_status) {
    case "EXPIRED":
      return (
        <Alert tone="error" title={t("adv_expiredTitle")}>
          {t("adv_expiredBody")}
        </Alert>
      );
    case "GRACE":
      return (
        <Alert tone="warning" title={t("adv_graceTitle")}>
          {t("adv_graceBody", { date: day(addDays(sub.expiry_date, sub.grace_period_days)) })}
        </Alert>
      );
    case "SUSPENDED":
      return (
        <Alert tone="error" title={t("adv_suspendedTitle")}>
          {t("adv_suspendedBody")}
        </Alert>
      );
    default:
      return null;
  }
}
