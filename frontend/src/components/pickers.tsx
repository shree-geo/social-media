"use client";

/** Customer and product search pickers shared by the order form and the lead sheet. */

import { useQuery } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useDeferredValue, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { ApiError, api } from "@/lib/api";
import { cx } from "@/lib/cx";
import type { CustomerListItem } from "@/lib/inbox";
import { formatMoney, type Product, type Variant } from "@/lib/sales";

/** Base input look without a width, for compact inputs that set their own. */
export const INPUT_BASE =
  "rounded-control border border-line-strong bg-surface px-3 py-2 text-base text-ink focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none";

export const INPUT = "w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base text-ink focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none";

export function CustomerPicker({ onPick }: { onPick: (c: { id: string; display_name: string }) => void }) {
  const t = useTranslations("Pickers");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const search = useDeferredValue(q.trim());
  const results = useQuery({
    queryKey: ["customers", "picker", search],
    queryFn: () => api<{ items: CustomerListItem[] }>("tenant", "GET", `/api/v1/customers?limit=8&q=${encodeURIComponent(search)}`),
    enabled: search.length > 0,
  });

  async function create() {
    setError(null);
    try {
      const created = await api<{ id: string; display_name: string }>("tenant", "POST", "/api/v1/customers", { display_name: name, phone: phone || null });
      onPick(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("couldntAddCustomer"));
    }
  }

  if (adding) {
    return (
      <div className="rounded-control border border-line p-4">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={INPUT} placeholder={t("customerName")} value={name} onChange={(e) => setName(e.target.value)} aria-label={t("customerName")} />
          <input className={INPUT} placeholder={t("phoneOptional")} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" aria-label={t("phone")} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button type="button" size="sm" onClick={create} disabled={!name.trim()}>
            {t("addCustomer")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
            {t("backToSearch")}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
        <input className={cx(INPUT, "pl-9")} placeholder={t("searchCustomerPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("findCustomer")} />
      </div>
      {search && (
        <ul className="mt-2 overflow-hidden rounded-control border border-line">
          {results.data?.items.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => onPick(c)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-sunken">
                <Avatar name={c.display_name} channel={c.channels[0]} size="sm" />
                <span className="min-w-0 flex-1 truncate text-ink">{c.display_name}</span>
                <span className="tabular text-sm text-ink-subtle">{c.phone_e164}</span>
              </button>
            </li>
          ))}
          {results.data?.items.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">{t("noOneFound")}</li>}
        </ul>
      )}
      <Button variant="quiet" size="sm" icon={UserPlus} onClick={() => setAdding(true)} className="mt-2">
        {t("newCustomer")}
      </Button>
    </div>
  );
}

export function ProductPicker({ onPick }: { onPick: (p: Product, v: Variant) => void }) {
  const t = useTranslations("Pickers");
  const [q, setQ] = useState("");
  const search = useDeferredValue(q.trim());
  const products = useQuery({
    queryKey: ["products", "picker", search],
    queryFn: () => api<{ items: Product[] }>("tenant", "GET", `/api/v1/products?active=true&limit=10&q=${encodeURIComponent(search)}`),
  });
  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
        <input className={cx(INPUT, "pl-9")} placeholder={t("searchProducts")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("findProduct")} />
      </div>
      <ul className="mt-2 max-h-64 overflow-y-auto rounded-control border border-line">
        {products.data?.items.flatMap((p) =>
          p.variants
            .filter((v) => v.is_active)
            .map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => onPick(p, v)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-sunken">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-ink">
                      {p.name}
                      {p.variants.length > 1 ? ` (${v.name})` : ""}
                    </span>
                    {v.stock !== null && <span className="text-xs text-ink-subtle">{t("inStock", { count: Number(v.stock) })}</span>}
                  </span>
                  <span className="tabular text-sm text-ink">{formatMoney(v.price, "NPR")}</span>
                </button>
              </li>
            )),
        )}
        {products.data?.items.length === 0 && (
          <li className="px-3 py-2 text-sm text-ink-muted">
            {t.rich("noProducts", {
              link: (chunks) => (
                <Link href="/products" className="text-primary underline">
                  {chunks}
                </Link>
              ),
            })}
          </li>
        )}
      </ul>
    </div>
  );
}
