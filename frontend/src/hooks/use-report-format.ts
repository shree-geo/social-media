"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { type ChartLabels } from "@/lib/report-format";
import { compactMoney, compactNumber, type MoneyUnits } from "@/lib/reports";

/** Money, counts, reply times and chart labels for the dashboard report, in the chosen language. */
export function useReportFormat() {
  const t = useTranslations("Reports");
  return useMemo(() => {
    const units: MoneyUnits = { lakh: t("lakh"), crore: t("crore"), rs: t("rs") };
    const chart: ChartLabels = {
      months: t.raw("chartMonths") as string[],
      am: t("am"),
      pm: t("pm"),
      weekOf: (date) => t("weekOf", { date }),
    };
    const replyTime = (seconds: number | null): string => {
      if (seconds === null) return "–";
      const minutes = Math.round(seconds / 60);
      if (minutes < 1) return t("replyLessThanMin");
      if (minutes < 60) return t("replyMin", { n: minutes });
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return minutes % 60 ? t("replyHourMin", { h: hours, m: minutes % 60 }) : t("replyHour", { h: hours });
      return t("replyDays", { count: Math.round(hours / 24) });
    };
    return {
      units,
      chart,
      money: (value: string | number, currency: string) => compactMoney(value, currency, units),
      number: (value: number) => compactNumber(value, units),
      replyTime,
    };
  }, [t]);
}
