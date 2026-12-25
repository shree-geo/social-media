import { api } from "@/lib/api";
import { type Product, type Variant } from "@/lib/sales";

export const UNITS = ["pcs", "set", "pair", "box", "kg", "m", "litre"];

/** `label` is a message key in `Products` (stock_out, stock_low); empty when stock is fine. */
export function stockState(v: Variant): { label: "stock_out" | "stock_low" | ""; tone: "danger" | "attention" | null } {
  if (v.stock === null) return { label: "", tone: null };
  const stock = Number(v.stock);
  if (stock <= 0) return { label: "stock_out", tone: "danger" };
  if (v.low_stock_threshold !== null && stock <= Number(v.low_stock_threshold)) return { label: "stock_low", tone: "attention" };
  return { label: "", tone: null };
}

export type VariantDraft = { name: string; sku: string; price: string; opening_stock: string };

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const MAX_PHOTO_MB = 5;

/** A message key in `Products` (photoType, photoSize), or null when the photo is fine. */
export function photoProblem(file: File): "photoType" | "photoSize" | null {
  if (!PHOTO_TYPES.includes(file.type)) return "photoType";
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) return "photoSize";
  return null;
}

export function uploadPhoto(productId: string, file: File) {
  const form = new FormData();
  form.append("photo", file);
  return api<Product>("tenant", "POST", `/api/v1/products/${productId}/photo`, form);
}

/** "" → null; "myshop.com/chair" → "https://myshop.com/chair"; undefined when it can't be a link. */
export function websiteLink(value: string): string | null | undefined {
  const v = value.trim();
  if (!v) return null;
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) && url.length <= 500 ? url : undefined;
}

/** The product exists but its photo did not upload; `reason` is the server text, if any. */
export class PhotoUploadFailed extends Error {
  constructor(public reason: string) {
    super(reason);
  }
}
