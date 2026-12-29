import type { LucideIcon } from "lucide-react";

/** An icon in a rounded square, beside a short point on the website. Decoration only: the text next to it says the same. */
export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-site-control bg-site text-accent-ink" aria-hidden>
      <Icon className="size-5.5" />
    </span>
  );
}
