"use client";

import { useQuery } from "@tanstack/react-query";
import { Package, Plus, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";

import { Button } from "@/components/atoms/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { api } from "@/lib/api";
import { type Product } from "@/lib/sales";

import { AddProduct } from "./_components/add-product";
import { ProductRow } from "./_components/product-row";

export function ProductsView() {
  const me = useMe();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const search = useDeferredValue(q.trim());
  const products = useQuery({
    queryKey: ["products", search],
    queryFn: () => api<{ items: Product[] }>("tenant", "GET", `/api/v1/products?limit=100&q=${encodeURIComponent(search)}`),
  });
  const canEdit = me.data?.permissions.includes("product.write") ?? false;

  return (
    <PageFrame width="wide">
      <PageHeader
        title="Products"
        description="What you sell, with prices and stock. Orders use these prices."
        actions={canEdit && <Button icon={Plus} onClick={() => setAdding(true)}>Add product</Button>}
      />
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-subtle" aria-hidden />
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>
        <input
          id="product-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or code"
          className="w-full rounded-control border border-line-strong bg-surface py-2.5 pr-3 pl-10 text-base text-ink placeholder:text-ink-subtle focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
        />
      </div>
      {products.isPending ? null : products.data?.items.length === 0 ? (
        <div className="rounded-panel border border-line bg-surface">
          <EmptyState
            icon={Package}
            title={search ? `Nothing matches "${search}"` : "No products yet"}
            action={!search && canEdit ? <Button icon={Plus} onClick={() => setAdding(true)}>Add your first product</Button> : undefined}
          >
            {search ? "Try part of the name or the product code." : "Add what you sell so orders can be created straight from a chat."}
          </EmptyState>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-panel border border-line bg-surface">
          {products.data?.items.map((p) => (
            <ProductRow key={p.id} product={p} canEdit={canEdit} />
          ))}
        </ul>
      )}
      {adding && <AddProduct onClose={() => setAdding(false)} />}
    </PageFrame>
  );
}

