"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { cx } from "@/lib/cx";
import { PHOTO_TYPES } from "@/lib/products";

import { ProductThumb } from "./product-thumb";

export function PhotoPicker({ src, onPick, onRemove, busy }: { src: string | null; onPick: (file: File) => void; onRemove?: () => void; busy?: boolean }) {
  const t = useTranslations("Products");
  return (
    <div className="flex items-center gap-3">
      <ProductThumb src={src} size="lg" />
      <div className="flex flex-wrap gap-2">
        <label className={cx("inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-sunken focus-within:ring-2 focus-within:ring-primary/25", busy && "pointer-events-none opacity-60")}>
          <ImagePlus className="size-4" aria-hidden />
          {src ? t("changePhoto") : t("addPhoto")}
          <input
            type="file"
            accept={PHOTO_TYPES.join(",")}
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // picking the same file again still fires
              if (file) onPick(file);
            }}
          />
        </label>
        {src && onRemove && (
          <Button type="button" size="sm" variant="ghost" icon={Trash2} onClick={onRemove} disabled={busy}>
            {t("remove")}
          </Button>
        )}
      </div>
    </div>
  );
}
