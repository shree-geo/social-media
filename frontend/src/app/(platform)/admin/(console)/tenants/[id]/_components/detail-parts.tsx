"use client";

import { useTranslations } from "next-intl";

import { Alert } from "@/components/molecules/alert";
import { useAdminText } from "@/hooks/use-admin-text";
import { addDays } from "@/lib/admin-subscription";
import { type SubscriptionDetail } from "@/lib/platform";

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
