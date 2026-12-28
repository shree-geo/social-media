import type { ReactNode } from "react";

/** Older shared parts of the public pages. Each goes away when its page gets the new design. */

/** Title band at the top of inner pages. */
export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-sm font-semibold text-primary">{eyebrow}</p>
        <h1 className="font-display mt-2 max-w-3xl text-4xl leading-[1.05] font-semibold text-ink sm:text-5xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-lg text-ink-muted">{children}</div>}
      </div>
    </section>
  );
}
