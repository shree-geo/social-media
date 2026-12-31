import { cx } from "@/lib/cx";

const TONE = {
  attention: "bg-attention text-on-attention",
  primary: "bg-primary-soft text-primary",
  nav: "bg-nav-active text-nav-ink",
} as const;

/** How many are waiting, beside a menu entry or a tab. Shows nothing at zero. */
export function CountBadge({ count = 0, tone = "attention" }: { count?: number; tone?: keyof typeof TONE }) {
  if (count === 0) return null;
  return <span className={cx("tabular min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold", TONE[tone])}>{count > 99 ? "99+" : count}</span>;
}
