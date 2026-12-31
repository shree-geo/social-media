import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

const LOOK = {
  question: {
    box: "border-b border-line transition-colors open:rounded-site-box open:border-transparent open:bg-site-quiet",
    title: "min-h-14 rounded-site-box px-4 py-3 text-site-name leading-snug font-semibold site-menu:px-6",
    body: "max-w-155 px-4 pb-4.5 text-site-body text-ink-muted site-menu:px-6",
  },
  list: {
    box: "rounded-site-control border border-line",
    title: "min-h-12 rounded-site-control px-4 text-site-small font-medium",
    body: "px-4 pb-2 text-site-small text-ink-muted",
  },
} as const;

/**
 * A line that opens to show more. The browser does the work (`<details>`), so it needs no JavaScript.
 * `question` for questions and answers, `list` for the contents of a long page on a phone.
 * Entries with the same `name` close each other.
 */
export function Disclosure({ title, look = "question", name, open, children }: { title: string; look?: keyof typeof LOOK; name?: string; open?: boolean; children: ReactNode }) {
  const style = LOOK[look];
  return (
    <details name={name} open={open} className={cx("group", style.box)}>
      <summary className={cx("flex cursor-pointer list-none items-center justify-between gap-5 text-ink [&::-webkit-details-marker]:hidden", style.title)}>
        {title}
        <Plus className="size-5 shrink-0 text-accent-ink group-open:hidden" aria-hidden />
        <Minus className="hidden size-5 shrink-0 text-accent-ink group-open:block" aria-hidden />
      </summary>
      <div className={style.body}>{children}</div>
    </details>
  );
}
