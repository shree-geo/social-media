"use client";

import { useTranslations } from "next-intl";

import { useDates } from "@/hooks/use-dates";
import { ApiError } from "@/lib/api";
import { showDay } from "@/lib/admin-subscription";
import type { SubscriptionEvent } from "@/lib/platform";

/** Words for the business page in the admin console: errors, dates, time left and the history lines. */
export function useAdminText() {
  const t = useTranslations("AdminBusiness");
  const d = useDates();
  const day = (value: string | null) => showDay(value, d.labels);
  const status = (code: string | null) => (code && t.has(`st_${code}`) ? t(`st_${code}`) : (code ?? ""));
  return {
    day,
    status,
    errorText: (err: unknown) => (err instanceof ApiError ? err.message : t("failed")),
    daysText: (days: number) => (days < 0 ? t("daysEnded", { count: -days }) : days === 0 ? t("endsToday") : t("daysLeft", { count: days })),
    describeEvent: (h: SubscriptionEvent): string => {
      switch (h.event_type) {
        case "created":
          return h.to_plan_name ? t("ev_created", { plan: h.to_plan_name, date: day(h.to_expiry_date) }) : t("ev_createdNoPlan", { date: day(h.to_expiry_date) });
        case "renewed":
          return t("ev_renewed", { date: day(h.to_expiry_date) });
        case "plan_changed":
          return h.from_plan_name === h.to_plan_name
            ? h.to_plan_name
              ? t("ev_priceChanged", { plan: h.to_plan_name })
              : t("ev_priceChangedNoPlan")
            : t("ev_planChanged", { from: h.from_plan_name ?? "?", to: h.to_plan_name ?? "?" });
        case "dates_changed":
          return t("ev_dates", { from: day(h.from_expiry_date), to: day(h.to_expiry_date) });
        case "status_changed":
          return t("ev_status", { from: status(h.from_status), to: status(h.to_status) });
      }
    },
  };
}
