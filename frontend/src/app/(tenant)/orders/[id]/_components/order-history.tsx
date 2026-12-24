import { useTranslations } from "next-intl";

import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { type Order } from "@/lib/sales";

/** Every status change on an order, collapsed by default. */
export function OrderHistory({ order }: { order: Order }) {
  const t = useTranslations("Orders");
  const labels = useLabels();
  const d = useDates();
  const history = order.history;
  return (
    <details className="group rounded-panel border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-semibold text-ink">
        {t("history")}
        <span className="text-sm font-normal text-ink-muted group-open:hidden">
          {t("changes", { count: history.length })}
        </span>
      </summary>
      <ol className="grid gap-3 border-t border-line px-5 py-4">
        {history.map((h, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
            <span>
              <span className="font-medium text-ink">{labels.status(h.to_status)}</span>
              <span className="text-ink-subtle"> {d.dateTime(h.at)}</span>
              {h.reason && <span className="block text-ink-muted">{h.reason}</span>}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
