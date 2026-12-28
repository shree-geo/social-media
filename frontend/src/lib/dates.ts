/**
 * Every function takes the words it needs as its last argument (`labels`); screens get them in the chosen
 * language from `useDates()` (hooks/use-dates.ts). Without `labels` the output is English, as before.
 *
 * Dates as Nepali businesses read them: Bikram Sambat (BS) first, with the AD date
 * available beside it or as a tooltip. Times stay in the device's clock.
 *
 *   bsDay(d)      → "11 Kartik"            (lists, chips)
 *   bsDate(d)     → "11 Kartik 2083"       (detail pages)
 *   adDay(d)      → "28 Oct 2026"          (the AD equivalent, for titles/tooltips)
 *   bothDates(d)  → "11 Kartik 2083 (28 Oct 2026)"
 *   dateTime(d)   → "11 Kartik 2083, 7:48 AM"
 *   shortDay(d)   → "Today" / "Yesterday" / "11 Kartik" (+ year when not this BS year)
 */
import NepaliDate from "nepali-date-converter";

type DateInput = string | Date;

/** The month names (BS and AD) and the words "Today" and "Yesterday", in one language. */
export type DateLabels = { bsMonths: string[]; adMonths: string[]; today: string; yesterday: string };

export const EN_LABELS: DateLabels = {
  bsMonths: ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Aswin", "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"],
  adMonths: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"],
  today: "Today",
  yesterday: "Yesterday",
};

const toDate = (value: DateInput): Date => (value instanceof Date ? value : new Date(value));

function bs(value: DateInput): NepaliDate | null {
  try {
    return new NepaliDate(toDate(value));
  } catch {
    return null; // outside the converter's range (roughly 1943–2042 AD): fall back to AD
  }
}

export function adDay(value: DateInput, labels: DateLabels = EN_LABELS): string {
  const d = toDate(value);
  return `${d.getDate()} ${labels.adMonths[d.getMonth()]} ${d.getFullYear()}`;
}

/** "28 Oct 2026, 7:48 AM": the AD date with the time, in the same style on every device. */
export function adDateTime(value: DateInput, labels: DateLabels = EN_LABELS): string {
  return `${adDay(value, labels)}, ${clock(value)}`;
}

export function bsDay(value: DateInput, labels: DateLabels = EN_LABELS): string {
  const n = bs(value);
  if (!n) {
    const d = toDate(value);
    return `${d.getDate()} ${labels.adMonths[d.getMonth()]}`;
  }
  return `${n.getDate()} ${labels.bsMonths[n.getMonth()]}`;
}

export function bsDate(value: DateInput, labels: DateLabels = EN_LABELS): string {
  const n = bs(value);
  return n ? `${n.getDate()} ${labels.bsMonths[n.getMonth()]} ${n.getYear()}` : adDay(value, labels);
}

export function bsYear(value: DateInput): number | null {
  return bs(value)?.getYear() ?? null;
}

export function bothDates(value: DateInput, labels: DateLabels = EN_LABELS): string {
  return `${bsDate(value, labels)} (${adDay(value, labels)})`;
}

export function clock(value: DateInput): string {
  return toDate(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function dateTime(value: DateInput, labels: DateLabels = EN_LABELS): string {
  return `${bsDate(value, labels)}, ${clock(value)}`;
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** "Today", "Yesterday", else the BS day; adds the BS year when it isn't the current one. */
export function shortDay(value: DateInput, labels: DateLabels = EN_LABELS, now = new Date()): string {
  const d = toDate(value);
  if (sameDay(d, now)) return labels.today;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return labels.yesterday;
  const year = bsYear(d);
  return year !== null && year !== bsYear(now) ? bsDate(d, labels) : bsDay(d, labels);
}
