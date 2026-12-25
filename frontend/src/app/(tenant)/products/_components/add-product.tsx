"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useMemo, useState } from "react";

import { Button, IconButton } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { Checkbox, Field, SelectField } from "@/components/molecules/form-fields";
import { useLabels } from "@/hooks/use-labels";
import { api, ApiError } from "@/lib/api";
import { MAX_PHOTO_MB, photoProblem, UNITS, uploadPhoto, type VariantDraft, websiteLink, PhotoUploadFailed } from "@/lib/products";
import { type Product, type TaxRate } from "@/lib/sales";

import { PhotoPicker } from "./photo-picker";

export function AddProduct({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Products");
  const labels = useLabels();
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
          throw new PhotoUploadFailed(e instanceof ApiError ? e.message : "");
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      onClose();
    },
    onError: (e) =>
      setError(
        e instanceof PhotoUploadFailed
          ? t("photoFailed", { reason: e.reason ? ` (${e.reason})` : "" })
          : e instanceof ApiError
            ? e.message
            : t("couldntSaveProduct"),
      ),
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
    if (!name.trim()) return setError(t("enterName"));
    if (variants.some((v) => v.price === "" || Number(v.price) < 0)) return setError(t("enterPrice"));
    if (websiteLink(website) === undefined) return setError(t("badLink"));
    save.mutate();
  }

  const update = (i: number, patch: Partial<VariantDraft>) => setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  return (
    <Modal title={t("addTitle")} size="lg" onClose={onClose}>
      <form onSubmit={submit}>
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset disabled={created !== null} className="min-w-0">
          <Field label={t("productName")} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} autoFocus />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <SelectField label={t("soldBy")} value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {labels.unit(u)}
                </option>
              ))}
            </SelectField>
            <SelectField label={t("vat")} value={taxRateId} onChange={(e) => setTaxRateId(e.target.value)}>
              <option value="">{t("businessDefault")}</option>
              {taxRates.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </SelectField>
          </div>
          <Checkbox label={t("trackStock")} hint={t("trackStockHint")} checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />

          <fieldset className="mt-2">
            <legend className="mb-2 text-sm font-medium text-ink">{multiple ? t("optionsLegend") : t("priceAndStock")}</legend>
            <div className="space-y-3">
              {variants.map((v, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 rounded-control bg-sunken/60 p-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end">
                  {multiple && (
                    <label className="col-span-2 text-sm sm:col-span-1">
                      <span className="mb-1 block text-ink-muted">{t("optionLabel")}</span>
                      <input value={v.name} onChange={(e) => update(i, { name: e.target.value })} placeholder={t("optionPlaceholder")} className="w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                    </label>
                  )}
                  <label className="text-sm">
                    <span className="mb-1 block text-ink-muted">{t("priceRs")}</span>
                    <input value={v.price} onChange={(e) => update(i, { price: e.target.value })} inputMode="decimal" placeholder="4500" className="tabular w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                  </label>
                  {trackStock && (
                    <label className="text-sm">
                      <span className="mb-1 block text-ink-muted">{t("inStockNow")}</span>
                      <input value={v.opening_stock} onChange={(e) => update(i, { opening_stock: e.target.value })} inputMode="decimal" placeholder="0" className="tabular w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                    </label>
                  )}
                  <label className="text-sm">
                    <span className="mb-1 block text-ink-muted">{t("codeOptional")}</span>
                    <input value={v.sku} onChange={(e) => update(i, { sku: e.target.value })} placeholder="CH-BLK" className="w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-base" />
                  </label>
                  {multiple && (
                    <IconButton icon={Trash2} label={t("removeOption")} size="sm" onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))} />
                  )}
                </div>
              ))}
            </div>
            <Button variant="quiet" size="sm" icon={Plus} onClick={() => setVariants((vs) => [...vs, { name: "", sku: "", price: "", opening_stock: "" }])} className="mt-2">
              {multiple ? t("addAnotherOption") : t("hasOptions")}
            </Button>
          </fieldset>

          <div className="mt-4">
            <Field
              label={t("websiteLink")}
              hint={t("websiteHint")}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              inputMode="url"
              autoComplete="url"
              placeholder={t("websiteExample")}
            />
          </div>
        </fieldset>

        <div className="mt-2">
          <p className="mb-2 text-sm font-medium text-ink">{t("photoOptional")}</p>
          <PhotoPicker
            src={preview}
            busy={save.isPending}
            onPick={(file) => {
              const problem = photoProblem(file);
              setError(problem ? t(problem, { mb: MAX_PHOTO_MB }) : null);
              if (!problem) setPhoto(file);
            }}
            onRemove={() => setPhoto(null)}
          />
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {created ? t("uploadAgain") : t("saveProduct")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
