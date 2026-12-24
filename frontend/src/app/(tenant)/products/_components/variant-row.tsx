"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { api, ApiError } from "@/lib/api";
import { stockState } from "@/lib/products";
import { formatMoney, formatQty, type Product, type Variant } from "@/lib/sales";

export function VariantRow({ product, variant, canEdit }: { product: Product; variant: Variant; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const [price, setPrice] = useState(variant.price ?? "");
  const [change, setChange] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["products"] });
  const onError = (e: unknown) => setError(e instanceof ApiError ? e.message : "Couldn't save.");
  const savePrice = useMutation({
    mutationFn: () => api("tenant", "PATCH", `/api/v1/products/variants/${variant.id}`, { price }),
    onSuccess: refresh,
    onError,
  });
  const adjust = useMutation({
    mutationFn: (delta: string) => api("tenant", "POST", `/api/v1/products/variants/${variant.id}/stock`, { change: delta, note: note || null }),
    onSuccess: () => {
      setChange("");
      setNote("");
      refresh();
    },
    onError,
  });
  const state = stockState(variant);
  return (
    <li className="grid gap-3 border-t border-line px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div>
        <p className="font-medium text-ink">{variant.is_default && product.variants.length === 1 ? "Price and stock" : variant.name}</p>
        <p className="text-xs text-ink-subtle">Code {variant.sku}</p>
        {error && <p className="mt-1 text-sm text-danger">{error}</p>}
      </div>
      {canEdit ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-ink-muted">Price (Rs.)</span>
            <span className="flex gap-1">
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className="tabular w-28 rounded-control border border-line-strong bg-surface px-2 py-1.5" />
              {price !== (variant.price ?? "") && (
                <Button size="sm" onClick={() => savePrice.mutate()} loading={savePrice.isPending}>
                  Save
                </Button>
              )}
            </span>
          </label>
          {product.track_inventory && (
            <div className="text-sm">
              <span className="mb-1 block text-ink-muted">
                Stock <strong className="tabular text-ink">{formatQty(variant.stock)}</strong> {state.tone && <Pill tone={state.tone}>{state.label}</Pill>}
              </span>
              <span className="flex gap-1">
                <input value={change} onChange={(e) => setChange(e.target.value)} inputMode="decimal" placeholder="Qty" aria-label="Quantity" className="tabular w-16 rounded-control border border-line-strong bg-surface px-2 py-1.5" />
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" className="w-32 rounded-control border border-line-strong bg-surface px-2 py-1.5" />
                <Button size="sm" variant="secondary" icon={Plus} disabled={!Number(change)} onClick={() => adjust.mutate(String(Math.abs(Number(change))))} aria-label="Add to stock">
                  In
                </Button>
                <Button size="sm" variant="secondary" icon={Minus} disabled={!Number(change)} onClick={() => adjust.mutate(String(-Math.abs(Number(change))))} aria-label="Remove from stock">
                  Out
                </Button>
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="tabular text-sm text-ink">
          {formatMoney(variant.price, "NPR")} {product.track_inventory && `· ${formatQty(variant.stock)} in stock`}
        </p>
      )}
    </li>
  );
}
