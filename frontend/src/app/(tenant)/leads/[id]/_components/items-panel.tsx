"use client";

import { PenLine, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button, IconButton } from "@/components/atoms/button";
import { leadErrorText } from "@/components/lead-actions";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import { INPUT, INPUT_BASE, ProductPicker } from "@/components/pickers";
import { usePatch } from "@/hooks/use-lead-patch";
import { cx } from "@/lib/cx";
import { isOpen, type Lead } from "@/lib/leads";
import { formatMoney, formatQty } from "@/lib/sales";

export type EditItem = { key: string; variant_id: string | null; description: string; quantity: string; unit_price: string };

export function ItemsPanel({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const patch = usePatch(lead);
  const [editing, setEditing] = useState<EditItem[] | null>(null);
  const [freeText, setFreeText] = useState("");
  const open = isOpen(lead.stage);

  const start = () =>
    setEditing(
      lead.items.map((i) => ({
        key: i.id,
        variant_id: i.variant_id,
        description: i.description,
        quantity: formatQty(i.quantity).replace(/,/g, ""),
        unit_price: i.unit_price,
      })),
    );
  const update = (key: string, p: Partial<EditItem>) => setEditing((list) => list?.map((i) => (i.key === key ? { ...i, ...p } : i)) ?? null);

  function save() {
    if (!editing || editing.length === 0) return;
    patch.mutate(
      {
        items: editing.map((i) => ({
          variant_id: i.variant_id,
          description: i.variant_id ? null : i.description,
          quantity: i.quantity,
          unit_price: i.unit_price === "" ? null : i.unit_price,
        })),
      },
      { onSuccess: () => setEditing(null) },
    );
  }

  return (
    <Panel
      title="What they want"
      actions={
        canWrite && open && !editing ? (
          <Button size="sm" variant="secondary" icon={PenLine} onClick={start}>
            Edit
          </Button>
        ) : undefined
      }
    >
      {patch.isError && <Alert tone="error">{leadErrorText(patch.error)}</Alert>}
      {editing ? (
        <div className="grid gap-3">
          <ul className="divide-y divide-line rounded-control border border-line">
            {editing.map((i) => (
              <li key={i.key} className="flex flex-wrap items-center gap-2 p-2.5">
                <span className="min-w-0 flex-1 basis-40 text-ink">
                  {i.description}
                  {!i.variant_id && <span className="ml-1.5 text-xs text-ink-subtle">(not in products)</span>}
                </span>
                <input className={cx(INPUT_BASE, "tabular w-20 px-2 py-1.5")} inputMode="decimal" value={i.quantity} onChange={(e) => update(i.key, { quantity: e.target.value })} aria-label={`Quantity of ${i.description}`} />
                <input className={cx(INPUT_BASE, "tabular w-24 px-2 py-1.5")} inputMode="decimal" value={i.unit_price} onChange={(e) => update(i.key, { unit_price: e.target.value })} aria-label={`Price of ${i.description}`} />
                <IconButton icon={Trash2} label={`Remove ${i.description}`} size="sm" onClick={() => setEditing((list) => list?.filter((x) => x.key !== i.key) ?? null)} />
              </li>
            ))}
          </ul>
          <ProductPicker
            onPick={(p, v) =>
              setEditing((list) => [
                ...(list ?? []),
                { key: crypto.randomUUID(), variant_id: v.id, description: p.variants.length > 1 ? `${p.name} (${v.name})` : p.name, quantity: "1", unit_price: v.price ?? "" },
              ])
            }
          />
          <div className="flex gap-2">
            <input className={INPUT} placeholder="Or describe something not in your products" value={freeText} onChange={(e) => setFreeText(e.target.value)} aria-label="Describe an item" />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={!freeText.trim()}
              onClick={() => {
                setEditing((list) => [...(list ?? []), { key: crypto.randomUUID(), variant_id: null, description: freeText.trim(), quantity: "1", unit_price: "" }]);
                setFreeText("");
              }}
            >
              Add
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="button" loading={patch.isPending} disabled={editing.length === 0} onClick={save}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {lead.items.map((i) => (
              <li key={i.id} className="flex items-baseline justify-between gap-3 py-2">
                <span className="text-ink">
                  <span className="tabular font-medium">{formatQty(i.quantity)} ×</span> {i.description}
                  {!i.variant_id && <span className="ml-1.5 text-xs text-ink-subtle">(not in products)</span>}
                </span>
                <span className="tabular text-sm text-ink-muted">
                  {Number(i.unit_price) > 0 ? formatMoney(Number(i.unit_price) * Number(i.quantity), lead.currency) : "No price yet"}
                </span>
              </li>
            ))}
          </ul>
          <p className="tabular mt-3 flex justify-between border-t border-line pt-3 font-semibold text-ink">
            <span>Expected value</span>
            {formatMoney(lead.expected_value, lead.currency)}
          </p>
        </>
      )}
    </Panel>
  );
}
