"use client";

import { Package } from "lucide-react";

import { cx } from "@/lib/cx";


export function ProductThumb({ src, size = "md" }: { src: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-20" : "size-10";
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- private, cookie-authenticated API image
    <img src={src} alt="" className={cx(box, "shrink-0 rounded-control bg-sunken object-cover")} />
  ) : (
    <span className={cx(box, "grid shrink-0 place-items-center rounded-control bg-primary-soft text-primary")}>
      <Package className={size === "lg" ? "size-8" : "size-5"} aria-hidden />
    </span>
  );
}
