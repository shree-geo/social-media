import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * The body of a detail page: the main column (what it is, what happened) and a narrow side column
 * (money, delivery, who follows up). On a phone the side column follows the main one.
 *
 *   <DetailLayout>
 *     <DetailMain>…</DetailMain>
 *     <DetailSide>…</DetailSide>
 *   </DetailLayout>
 */
export function DetailLayout({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]", className)}>{children}</div>;
}

export function DetailMain({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 content-start gap-6">{children}</div>;
}

export function DetailSide({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 content-start gap-4">{children}</div>;
}
