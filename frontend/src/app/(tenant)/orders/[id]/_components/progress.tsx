"use client";

import { useTranslations } from "next-intl";

import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { cx } from "@/lib/cx";
import { clock } from "@/lib/dates";
import { type Order } from "@/lib/sales";

export const STEP_RANK: Record<string, number> = {
  NEW: 0,
  CONFIRMED: 1,
  PROCESSING: 2,
  READY_FOR_DELIVERY: 3,
  OUT_FOR_DELIVERY: 4,
  DELIVERED: 5,
};

export const STEPS = [
  { key: "step_new", statuses: ["NEW"] },
  { key: "step_confirmed", statuses: ["CONFIRMED", "PROCESSING"] },
  { key: "step_ready", statuses: ["READY_FOR_DELIVERY"] },
  { key: "step_out", statuses: ["OUT_FOR_DELIVERY"] },
  { key: "step_delivered", statuses: ["DELIVERED"] },
];

/** Where the order is in its flow, with when each step happened. */
export function Progress({ order }: { order: Order }) {
  const t = useTranslations("Orders");
  const labels = useLabels();
  const d = useDates();
  const reached = (statuses: string[]) => order.history.filter((h) => statuses.includes(h.to_status)).at(-1)?.at ?? null;
  const currentIndex = STEPS.findIndex((s) => s.statuses.includes(order.status));
  const lastGood = Math.max(
    currentIndex,
    ...STEPS.map((s, i) => (reached(s.statuses) ? i : -1)),
  );
  const stoppedAt = ["CANCELLED", "REJECTED", "RETURNED"].includes(order.status) ? order.history.at(-1) : null;
  return (
    <section aria-label={t("progress")} className="rounded-panel border border-line bg-surface px-5 py-4">
      <ol className="grid grid-cols-5 gap-2">
        {STEPS.map((step, i) => {
          const at = reached(step.statuses);
          const done = i < lastGood || (i === lastGood && step.statuses.includes("DELIVERED") && !!at);
          const current = !stoppedAt && i === currentIndex && !done;
          return (
            <li key={step.key} className="relative min-w-0 pt-5" aria-current={current ? "step" : undefined}>
              <span className={cx("absolute top-[5px] right-0 left-0 h-[3px] rounded-full", i <= lastGood ? "bg-stage-ready" : "bg-line")} aria-hidden />
              <span
                className={cx(
                  "absolute top-0 left-0 size-[13px] rounded-full border-2",
                  done ? "border-stage-ready bg-stage-ready" : current ? "border-stage-ready bg-surface ring-4 ring-stage-ready-soft" : "border-line-strong bg-surface",
                )}
                aria-hidden
              />
              <p className={cx("text-xs leading-tight max-sm:break-words sm:truncate sm:text-sm", done || current ? "font-semibold text-ink" : "text-ink-subtle")}>{t(step.key)}</p>
              <p className="truncate text-xs text-ink-subtle max-sm:hidden">{at ? `${d.shortDay(at)}, ${clock(at)}` : done || current ? "" : t("notYet")}</p>
            </li>
          );
        })}
      </ol>
      {stoppedAt && (
        <p className="mt-3 rounded-control bg-stage-bad-soft px-3 py-2 text-sm text-stage-bad">
          <strong className="font-semibold">{labels.status(order.status)}</strong> {d.shortDay(stoppedAt.at)}
          {stoppedAt.reason && `: ${stoppedAt.reason}`}
        </p>
      )}
    </section>
  );
}
