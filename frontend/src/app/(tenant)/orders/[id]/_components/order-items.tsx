import { useTranslations } from "next-intl";

import { formatMoney, formatQty, type Order } from "@/lib/sales";

/** The lines of an order and its totals. */
export function OrderItems({ order }: { order: Order }) {
  const tr = useTranslations("Orders");
  const t = order.totals;
  return (
    <section className="rounded-panel border border-line bg-surface" aria-label={tr("items")}>
      <div
        role="region"
        aria-label={tr("itemsInOrder")}
        tabIndex={0}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <table className="tabular w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs font-semibold text-ink-muted">
              <th scope="col" className="px-5 py-3 font-semibold">{tr("colItem")}</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">{tr("colQty")}</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold max-sm:hidden">{tr("colRate")}</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">{tr("colTotal")}</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((l) => (
              <tr key={l.id} className="border-b border-line align-top">
                <td className="px-5 py-3">
                  <p className="font-medium text-ink">{l.description}</p>
                  <p className="text-xs text-ink-muted">
                    {[
                      l.sku,
                      tr("each", { price: formatMoney(l.unit_price) }),
                      Number(l.discount_amount) > 0 && tr("off", { amount: formatMoney(l.discount_amount) }),
                      Number(l.tax_rate) > 0 && tr("vat", { rate: formatQty(l.tax_rate) }),
                    ]
                      .filter(Boolean)
                      .join(". ")}
                  </p>
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap text-ink">
                  {formatQty(l.quantity)} {l.unit}
                </td>
                <td className="px-3 py-3 text-right text-ink max-sm:hidden">{formatMoney(l.unit_price)}</td>
                <td className="px-5 py-3 text-right font-medium text-ink">{formatMoney(l.line_total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-ink-muted">
            {Number(t.discount_total) > 0 && (
              <tr>
                <td colSpan={4} className="px-5 pt-3">
                  <div className="flex justify-between gap-4">
                    <span>{tr("discountIncluded")}</span>
                    <span>− {formatMoney(t.discount_total)}</span>
                  </div>
                </td>
              </tr>
            )}
            {Number(t.tax_total) > 0 && (
              <tr>
                <td colSpan={4} className="px-5 pt-2">
                  <div className="flex justify-between gap-4">
                    <span>{tr("vatLabel")}</span>
                    <span>{formatMoney(t.tax_total)}</span>
                  </div>
                </td>
              </tr>
            )}
            {Number(t.shipping_fee) > 0 && (
              <tr>
                <td colSpan={4} className="px-5 pt-2">
                  <div className="flex justify-between gap-4">
                    <span>{tr("deliveryLabel")}</span>
                    <span>{formatMoney(t.shipping_fee)}</span>
                  </div>
                </td>
              </tr>
            )}
            <tr>
              <td colSpan={4} className="px-5 pt-3 pb-4">
                <div className="flex items-baseline justify-between gap-4 border-t-2 border-ink pt-3">
                  <span className="text-base font-semibold text-ink">{tr("total")}</span>
                  <span className="figure text-2xl text-ink">{formatMoney(t.grand_total, t.currency)}</span>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
