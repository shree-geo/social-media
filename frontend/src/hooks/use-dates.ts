"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { adDateTime, adDay, bothDates, bsDate, bsDay, type DateLabels, dateTime, shortDay } from "@/lib/dates";

/**
 * The date helpers of `lib/dates.ts`, bound to the chosen language (month names, "Today", "Yesterday").
 * Call it once in a component: `const d = useDates();` then `d.bsDate(value)`.
 */
export function useDates() {
  const t = useTranslations("Dates");
  return useMemo(() => {
    const labels: DateLabels = {
      bsMonths: t.raw("bsMonths") as string[],
      adMonths: t.raw("adMonths") as string[],
      today: t("today"),
      yesterday: t("yesterday"),
    };
    return {
      labels,
      adDay: (value: Parameters<typeof adDay>[0]) => adDay(value, labels),
      adDateTime: (value: Parameters<typeof adDateTime>[0]) => adDateTime(value, labels),
      bsDay: (value: Parameters<typeof bsDay>[0]) => bsDay(value, labels),
      bsDate: (value: Parameters<typeof bsDate>[0]) => bsDate(value, labels),
      bothDates: (value: Parameters<typeof bothDates>[0]) => bothDates(value, labels),
      dateTime: (value: Parameters<typeof dateTime>[0]) => dateTime(value, labels),
      shortDay: (value: Parameters<typeof shortDay>[0]) => shortDay(value, labels),
    };
  }, [t]);
}
