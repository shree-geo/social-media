import { getLocale, getTranslations } from "next-intl/server";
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

/** Legal pages: table of contents beside the text on wide screens. */
export async function LegalLayout({ sections, children }: { sections: { id: string; title: string }[]; children: ReactNode }) {
  const t = await getTranslations("Site");
  const locale = await getLocale();
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <nav aria-label={t("onThisPage")} className="hidden lg:block">
        <div className="sticky top-24">
          <p className="text-sm font-semibold text-ink">{t("onThisPage")}</p>
          <ul className="mt-3 grid gap-2 border-l border-line text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="-ml-px block border-l border-transparent pl-4 text-ink-muted hover:border-primary hover:text-ink"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <article className="max-w-3xl leading-relaxed text-ink">
        {locale !== "en" && (
          <p lang="ne" className="mb-6 rounded-control border border-line bg-sunken px-4 py-3 text-sm text-ink-muted">
            {t("legalNote")}
          </p>
        )}
        {children}
      </article>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-line py-8 first:pt-0 last:border-b-0">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-3 grid gap-3">{children}</div>
    </section>
  );
}
