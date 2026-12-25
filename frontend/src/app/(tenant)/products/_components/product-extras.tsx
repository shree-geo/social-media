"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { api, ApiError } from "@/lib/api";
import { MAX_PHOTO_MB, photoProblem, uploadPhoto, websiteLink } from "@/lib/products";
import { type Product } from "@/lib/sales";

import { PhotoPicker } from "./photo-picker";

export function ProductExtras({ product, canEdit }: { product: Product; canEdit: boolean }) {
  const t = useTranslations("Products");
  const queryClient = useQueryClient();
  const [website, setWebsite] = useState(product.website_url ?? "");
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    setError(null);
    queryClient.invalidateQueries({ queryKey: ["products"] });
  };
  const onError = (e: unknown) => setError(e instanceof ApiError ? e.message : t("couldntSave"));
  const setPhoto = useMutation({ mutationFn: (file: File) => uploadPhoto(product.id, file), onSuccess: refresh, onError });
  const removePhoto = useMutation({ mutationFn: () => api("tenant", "DELETE", `/api/v1/products/${product.id}/photo`), onSuccess: refresh, onError });
  const saveLink = useMutation({
    mutationFn: (url: string | null) => api<Product>("tenant", "PATCH", `/api/v1/products/${product.id}`, { website_url: url }),
    onSuccess: (saved) => {
      setWebsite(saved.website_url ?? "");
      refresh();
    },
    onError,
  });
  const link = product.website_url && (
    <a href={product.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
      {t("viewOnWebsite")}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );

  if (!canEdit) return link ? <li className="border-t border-line px-4 py-3">{link}</li> : null;
  return (
    <li className="grid gap-4 border-t border-line px-4 py-3 sm:grid-cols-[auto_1fr] sm:items-end">
      <PhotoPicker
        src={product.photo_url}
        busy={setPhoto.isPending || removePhoto.isPending}
        onPick={(file) => {
          const problem = photoProblem(file);
          if (problem) setError(t(problem, { mb: MAX_PHOTO_MB }));
          else setPhoto.mutate(file);
        }}
        onRemove={() => removePhoto.mutate()}
      />
      <div className="text-sm">
        <label htmlFor={`website-${product.id}`} className="mb-1 flex items-center justify-between gap-2 text-ink-muted">
          {t("websiteLink")} {link}
        </label>
        <span className="flex gap-1">
          <input
            id={`website-${product.id}`}
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            inputMode="url"
            placeholder={t("websiteExample")}
            className="min-w-0 flex-1 rounded-control border border-line-strong bg-surface px-2 py-1.5"
          />
          {website.trim() !== (product.website_url ?? "") && (
            <Button
              size="sm"
              loading={saveLink.isPending}
              onClick={() => {
                const url = websiteLink(website);
                if (url === undefined) setError(t("badLink"));
                else saveLink.mutate(url);
              }}
            >
              {t("save")}
            </Button>
          )}
        </span>
      </div>
      {error && <p className="text-sm text-danger sm:col-span-2">{error}</p>}
    </li>
  );
}
