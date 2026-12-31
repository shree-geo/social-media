import type { ReactNode } from "react";

import { Ring } from "@/components/atoms/ring";

/** Cream band at the top of a page such as About: title, one line, and the big ring (above the title on small screens). */
export function PageHero({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-site-quiet">
      <div className="mx-auto max-w-site-page px-site-gutter pt-7 pb-8 site-wide:flex site-wide:min-h-62 site-wide:items-center site-wide:justify-between site-wide:gap-10 site-wide:py-6 site-wide:pr-36">
        <Ring className="-ml-0.5 mb-3.5 size-18 site-wide:order-last site-wide:m-0 site-wide:size-50 site-wide:shrink-0" />
        <div className="max-w-150">
          <h1 className="text-site-title font-semibold text-balance text-ink">{title}</h1>
          <p className="mt-3 text-site-intro leading-normal text-balance text-ink-muted">{children}</p>
        </div>
      </div>
    </section>
  );
}
