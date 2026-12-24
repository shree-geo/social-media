"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useMemo, useState } from "react";

import { Button, IconButton } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Checkbox, Field, SelectField } from "@/components/molecules/form-fields";
import { api, ApiError } from "@/lib/api";
import { photoProblem, UNITS, uploadPhoto, type VariantDraft, websiteLink, PhotoUploadFailed } from "@/lib/products";
import { type Product, type TaxRate } from "@/lib/sales";

import { PhotoPicker } from "./photo-picker";

export function AddProduct({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const taxRates = useQuery({ queryKey: ["tax-rates"], queryFn: () => api<TaxRate[]>("tenant", "GET", "/api/v1/tax-rates") });
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("pcs");
  const [taxRateId, setTaxRateId] = useState("");
  const [trackStock, setTrackStock] = useState(true);
  const [variants, setVariants] = useState<VariantDraft[]>([{ name: "", sku: "", price: "", opening_stock: "" }]);
  const [website, setWebsite] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  // Set once the product exists, so a failed photo upload is retried without creating it twice.
  const [created, setCreated] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const multiple = variants.length > 1;

  const save = useMutation({
    mutationFn: async () => {
      const product = created ?? (await createProduct());
      if (!created) {
        setCreated(product);
        queryClient.invalidateQueries({ queryKey: ["products"] });
      }
      if (photo) {
        await uploadPhoto(product.id, photo).catch((e: unknown) => {
          const reason = e instanceof ApiError ? ` (${e.message})` : "";
          throw new PhotoUploadFailed(`The product is saved, but the photo didn't upload${reason}. Try again, or close and add it later.`);
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onClose();
    },
    onError: (e) => setError(e instanceof PhotoUploadFailed || e instanceof ApiError ? e.message : "Couldn't save the product."),
  });

  function createProduct() {
    return api<Product>("tenant", "POST", "/api/v1/products", {
      name,
      website_url: websiteLink(website),
      unit,
      tax_rate_id: taxRateId || null,
      track_inventory: trackStock,
      variants: variants.map((v) => ({
        name: v.name || "Default",
        sku: v.sku || null,
        price: v.price,
        opening_stock: trackStock ? v.opening_stock || "0" : "0",
      })),
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Enter the product name.");
    if (variants.some((v) => v.price === "" || Number(v.price) < 0)) return setError("Enter a price for every option.");
    if (websiteLink(website) === undefined) return setError("Enter a website link like myshop.com/office-chair, or leave it empty.");
    save.mutate();
  }

  const update = (i: number, patch: Partial<VariantDraft>) => setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  return (
    <Modal title="Add a product" size="lg" onClose={onClose}>
      <form onSubmit={submit}>
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset disabled={created !== null} className="min-w-0">
          <Field label="Product name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Office chair" autoFocus />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <SelectField label="Sold by" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </SelectField>
            <SelectField label="VAT" value={taxRateId} onChange={(e) => setTaxRateId(e.target.value)}>
              <option value="">Business default</option>
              {taxRates.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </SelectField>
          </div>
          <Checkbox label="Track stock for this product" hint="Stock goes down when an order is confirmed, and back up if it's cancelled." checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />

          <fieldset className="mt-2">
            <legend className="mb-2 text-sm font-medium text-ink">{multiple ? "Options (colour, size …)" : "Price and stock"}</legend>
            <div className="space-y-3">
              {variants.map((v, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 rounded-control bg-sunken/60 p-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end">
                  {multiple && (
                    <label className="col-span-2 text-sm sm:col-span-1">
                      <span className="mb-1 block text-ink-muted">Option</span>
                      <input value={v.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="Black" className="w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                    </label>
                  )}
                  <label className="text-sm">
                    <span className="mb-1 block text-ink-muted">Price (Rs.)</span>
                    <input value={v.price} onChange={(e) => update(i, { price: e.target.value })} inputMode="decimal" placeholder="4500" className="tabular w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                  </label>
                  {trackStock && (
                    <label className="text-sm">
                      <span className="mb-1 block text-ink-muted">In stock now</span>
                      <input value={v.opening_stock} onChange={(e) => update(i, { opening_stock: e.target.value })} inputMode="decimal" placeholder="0" className="tabular w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                    </label>
                  )}
                  <label className="text-sm">
                    <span className="mb-1 block text-ink-muted">Code (optional)</span>
                    <input value={v.sku} onChange={(e) => update(i, { sku: e.target.value })} placeholder="CH-BLK" className="w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                  </label>
                  {multiple && (
                    <IconButton icon={Trash2} label="Remove option" size="sm" onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))} />
                  )}
                </div>
              ))}
            </div>
            <Button variant="quiet" size="sm" icon={Plus} onClick={() => setVariants((vs) => [...vs, { name: "", sku: "", price: "", opening_stock: "" }])} className="mt-2">
              {multiple ? "Add another option" : "This product comes in options (colour, size …)"}
            </Button>
          </fieldset>

          <div className="mt-4">
            <Field
              label="Website link (optional)"
              hint="This product's page on your website, so your team can share it in chats."
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              inputMode="url"
              autoComplete="url"
              placeholder="myshop.com/office-chair"
            />
          </div>
        </fieldset>

        <div className="mt-2">
          <p className="mb-2 text-sm font-medium text-ink">Photo (optional)</p>
          <PhotoPicker
            src={preview}
            busy={save.isPending}
            onPick={(file) => {
              const problem = photoProblem(file);
              setError(problem);
              if (!problem) setPhoto(file);
            }}
            onRemove={() => setPhoto(null)}
          />
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {created ? "Upload photo again" : "Save product"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
