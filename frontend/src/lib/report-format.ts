import { type Dashboard } from "@/lib/reports";

export type ChartLabels = { months: string[]; am: string; pm: string; weekOf: (date: string) => string };

export const EN_CHART_LABELS: ChartLabels = {
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  am: "AM",
  pm: "PM",
  weekOf: (date) => `Week of ${date}`,
};

/** Wall-clock parts straight from the API's ISO string, so labels stay in the business's timezone
 * whatever timezone the browser is in. */
export function bucketLabel(
  iso: string,
  bucket: Dashboard["window"]["bucket"],
  long = false,
  labels: ChartLabels = EN_CHART_LABELS,
): string {
  const [day, clock] = iso.split("T");
  const [, month, date] = day.split("-").map(Number);
  if (bucket === "hour") {
    const hour = Number(clock.slice(0, 2));
    const h = hour % 12 || 12;
    return `${h} ${hour < 12 ? labels.am : labels.pm}${long ? `, ${date} ${labels.months[month - 1]}` : ""}`;
  }
  const label = `${date} ${labels.months[month - 1]}`;
  return bucket === "week" && long ? labels.weekOf(label) : label;
}

/** The window runs up to now (so the last bar is "today so far"). */
export function isCurrent(data: Dashboard): boolean {
  return new Date(data.window.end).getTime() > Date.now() - 60_000;
}

export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= max / 2) ?? 10;
  return Math.ceil(max / (step * magnitude)) * step * magnitude;
}
