import { ApiError } from "@/lib/api";
import { adDay } from "@/lib/dates";
import { CYCLE_MONTHS, type SubscriptionEvent } from "@/lib/platform";
import { formatMoney } from "@/lib/sales";

export const errorText = (err: unknown) => (err instanceof ApiError ? err.message : "That didn't work. Check your connection and try again.");

/* Dates are plain YYYY-MM-DD calendar days; never let a timezone shift them. */

export function parseDay(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDay(value: string | Date): string {
  const date = typeof value === "string" ? parseDay(value) : value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function showDay(value: string | null): string {
  return value ? adDay(parseDay(value)) : "—";
}

export function addDays(value: string, days: number): string {
  const date = parseDay(value);
  date.setDate(date.getDate() + days);
  return formatDay(date);
}

export function addMonths(value: string, months: number): string {
  const date = parseDay(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return formatDay(date);
}

/** Last day of one billing period starting on ``start`` (same rule as the backend's period_end). */
export function periodEnd(start: string, cycle: string): string {
  return addDays(addMonths(start, CYCLE_MONTHS[cycle] ?? 12), -1);
}

export function todayDay(): string {
  return formatDay(new Date());
}

export function money(amount: string, currency = "NPR"): string {
  return formatMoney(amount, currency);
}

export function daysText(days: number): string {
  if (days < 0) return `ended ${-days} day${days === -1 ? "" : "s"} ago`;
  if (days === 0) return "ends today";
  return `${days} day${days === 1 ? "" : "s"} left`;
}

/* Page ---------------------------------------------------------------------------------- */

export const STATUS_WORD: Record<string, string> = {
  TRIAL: "trial",
  ACTIVE: "active",
  GRACE: "grace period",
  EXPIRED: "expired",
  SUSPENDED: "suspended",
  CANCELLED: "cancelled",
};

export function describeEvent(h: SubscriptionEvent): string {
  switch (h.event_type) {
    case "created":
      return `Subscription started on ${h.to_plan_name ?? "a package"}, until ${showDay(h.to_expiry_date)}`;
    case "renewed":
      return `Renewed until ${showDay(h.to_expiry_date)}`;
    case "plan_changed":
      return h.from_plan_name === h.to_plan_name
        ? `Payment schedule or price changed on ${h.to_plan_name ?? "the package"}`
        : `Package changed from ${h.from_plan_name ?? "?"} to ${h.to_plan_name ?? "?"}`;
    case "dates_changed":
      return `Expiry moved from ${showDay(h.from_expiry_date)} to ${showDay(h.to_expiry_date)}`;
    case "status_changed":
      return `Status changed from ${STATUS_WORD[h.from_status ?? ""] ?? h.from_status} to ${STATUS_WORD[h.to_status ?? ""] ?? h.to_status}`;
  }
}

/* Dialogs --------------------------------------------------------------------------------- */
