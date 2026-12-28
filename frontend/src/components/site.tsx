import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

/** Older shared parts of the public pages. Each goes away when its page gets the new design. */

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 font-semibold transition-colors";
export const PRIMARY_BUTTON = `${BUTTON} bg-primary text-on-primary hover:bg-primary-hover`;
export const SECONDARY_BUTTON = `${BUTTON} border border-line-strong bg-surface text-ink hover:bg-sunken`;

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

/** Call to action band shared by every page. */
export async function ContactBand() {
  const t = await getTranslations("Site");
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-6 rounded-panel bg-nav px-6 py-10 text-nav-ink sm:px-10 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-3xl font-semibold">{t("bandTitle")}</h2>
          <p className="mt-2 text-nav-ink-muted">{t("bandBody")}</p>
        </div>
        <Link href="/contact" className={PRIMARY_BUTTON}>
          {t("talkToUs")}
        </Link>
      </div>
    </section>
  );
}
