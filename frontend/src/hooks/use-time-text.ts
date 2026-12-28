"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";

import { useDates } from "@/hooks/use-dates";

function clockOf(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Times and "how long" texts for lists, threads and follow-ups, in the chosen language:
 * "5m", "Yesterday", "21 hours", "Tomorrow 10:00 AM". Weekday names come from our own messages
 * because browsers don't all carry Nepali weekday data.
 */
export function useTimeText() {
  const t = useTranslations("Time");
  const d = useDates();
  return useMemo(() => {
    const weekdays = t.raw("weekdays") as string[];
    const weekdaysShort = t.raw("weekdaysShort") as string[];

    /** Short relative time for lists: "now", "5m", "3h", "Yesterday", "11 Kartik". */
    const listTime = (iso: string | null): string => {
      if (!iso) return "";
      const date = new Date(iso);
      const minutes = Math.round((Date.now() - date.getTime()) / 60_000);
      if (minutes < 1) return t("now");
      if (minutes < 60) return t("minutesShort", { n: minutes });
      if (minutes < 12 * 60 && date.toDateString() === new Date().toDateString()) return t("hoursShort", { n: Math.round(minutes / 60) });
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      if (date.toDateString() === yesterday.toDateString()) return d.labels.yesterday;
      return d.shortDay(date);
    };

    /** Day heading in a thread: "Today", "Yesterday", or "Thursday, 9 Poush". */
    const dayLabel = (iso: string): string => {
      const date = new Date(iso);
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);
      if (date.toDateString() === today.toDateString()) return d.labels.today;
      if (date.toDateString() === yesterday.toDateString()) return d.labels.yesterday;
      return `${weekdays[date.getDay()]}, ${d.shortDay(date)}`;
    };

    /** How long a reply window stays open ("21 hours"), or null when it is closed. */
    const windowRemaining = (closesAt: string | null): string | null => {
      if (!closesAt) return null;
      const minutes = Math.floor((new Date(closesAt).getTime() - Date.now()) / 60_000);
      if (minutes <= 0) return null;
      if (minutes < 60) return t("remMinutes", { count: minutes });
      const hours = Math.floor(minutes / 60);
      if (hours < 48) return t("remHours", { count: hours });
      return t("remDays", { count: Math.floor(hours / 24) });
    };

    /** When the customer last wrote: "5 hours ago", "3 days ago". */
    const lastWrote = (lastInboundAt: string | null): string => {
      if (!lastInboundAt) return t("wroteNever");
      const hours = Math.round((Date.now() - new Date(lastInboundAt).getTime()) / 3_600_000);
      return hours < 48 ? t("wroteHours", { count: hours }) : t("wroteDays", { count: Math.round(hours / 24) });
    };

    /** A follow-up's due time: "Today 10:00 AM", "Fri 2:00 PM", or a date. */
    const followup = (iso: string | null): { text: string; overdue: boolean; today: boolean } | null => {
      if (!iso) return null;
      const at = new Date(iso);
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const dayDiff = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime() - startOfToday.getTime()) / 86_400_000);
      const time = clockOf(at);
      let text: string;
      if (dayDiff === 0) text = t("followToday", { time });
      else if (dayDiff === 1) text = t("followTomorrow", { time });
      else if (dayDiff === -1) text = t("followYesterday", { time });
      else if (dayDiff > 1 && dayDiff < 7) text = t("followWeekday", { day: weekdaysShort[at.getDay()], time });
      else text = d.shortDay(at);
      return { text, overdue: at.getTime() < now.getTime(), today: dayDiff === 0 };
    };

    return { listTime, dayLabel, windowRemaining, lastWrote, followup };
  }, [t, d]);
}
