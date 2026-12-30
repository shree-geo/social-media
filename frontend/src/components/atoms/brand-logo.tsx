import { BrandMark } from "@/components/atoms/brand-mark";
import { brand } from "@/config/brand";
import { cx } from "@/lib/cx";

/** The logo with the product name beside it, in the website size. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-[0.3em] text-site-logo leading-none font-semibold tracking-tight whitespace-nowrap text-ink", className)}>
      <BrandMark className="size-[1.4em]" />
      {brand.name}
    </span>
  );
}
