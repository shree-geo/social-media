import { adDay, type DateLabels, EN_LABELS } from "@/lib/dates";
import { CYCLE_MONTHS } from "@/lib/platform";
import { formatMoney } from "@/lib/sales";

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

export function showDay(value: string | null, labels: DateLabels = EN_LABELS): string {
  return value ? adDay(parseDay(value), labels) : "—";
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
