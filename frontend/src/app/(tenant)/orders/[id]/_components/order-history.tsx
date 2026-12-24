import { useDates } from "@/hooks/use-dates";
import { STATUS_LABEL, type Order } from "@/lib/sales";

/** Every status change on an order, collapsed by default. */
export function OrderHistory({ order }: { order: Order }) {
  const d = useDates();
  const history = order.history;
  return (
    <details className="group rounded-panel border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-semibold text-ink">
        History
        <span className="text-sm font-normal text-ink-muted group-open:hidden">
          {history.length} {history.length === 1 ? "change" : "changes"}
        </span>
      </summary>
      <ol className="grid gap-3 border-t border-line px-5 py-4">
        {history.map((h, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
            <span>
              <span className="font-medium text-ink">{STATUS_LABEL[h.to_status] ?? h.to_status}</span>
              <span className="text-ink-subtle"> {d.dateTime(h.at)}</span>
              {h.reason && <span className="block text-ink-muted">{h.reason}</span>}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
