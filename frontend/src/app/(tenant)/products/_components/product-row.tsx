"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Pill } from "@/components/atoms/pill";
import { useLabels } from "@/hooks/use-labels";
import { cx } from "@/lib/cx";
import { stockState } from "@/lib/products";
import { formatMoney, formatQty, type Product } from "@/lib/sales";

import { ProductExtras } from "./product-extras";
import { ProductThumb } from "./product-thumb";
import { VariantRow } from "./variant-row";

export function ProductRow({ product, canEdit }: { product: Product; canEdit: boolean }) {
  const t = useTranslations("Products");
  const labels = useLabels();
  const [open, setOpen] = useState(false);
  const prices = product.variants.map((v) => Number(v.price ?? 0));
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const totalStock = product.track_inventory ? product.variants.reduce((sum, v) => sum + Number(v.stock ?? 0), 0) : null;
  const warning = product.variants.map(stockState).find((s) => s.tone === "danger") ?? product.variants.map(stockState).find((s) => s.tone);
  return (
    <li className="border-b border-line last:border-b-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken/60">
        <ProductThumb src={product.photo_url} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium text-ink">{product.name}</span>
            {!product.is_active && <Pill>{t("hidden")}</Pill>}
            {warning?.tone && <Pill tone={warning.tone}>{t(warning.label as "stock_out" | "stock_low")}</Pill>}
          </span>
          <span className="tabular block text-sm text-ink-muted">
            {low === high ? formatMoney(low, "NPR") : `${formatMoney(low, "NPR")} – ${formatMoney(high, "NPR")}`}
            {product.variants.length > 1 && ` · ${t("options", { count: product.variants.length })}`}
            {totalStock !== null && ` · ${t("inStock", { qty: formatQty(String(totalStock)), unit: labels.unit(product.unit) })}`}
          </span>
        </span>
        <ChevronDown className={cx("size-5 text-ink-subtle transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul className="bg-paper/60">
          <ProductExtras product={product} canEdit={canEdit} />
          {product.variants.map((v) => (
            <VariantRow key={v.id} product={product} variant={v} canEdit={canEdit} />
          ))}
        </ul>
      )}
    </li>
  );
}
