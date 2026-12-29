import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { Disclosure } from "@/components/molecules/disclosure";
import { FactRows } from "@/components/molecules/fact-rows";
import { ContactRows } from "@/components/organisms/contact-rows";
import { routes } from "@/config/routes";
import { fillBlanks, type LegalBlock, legalDate, type LegalSection, type LegalText } from "@/lib/legal";
import type { Locale } from "@/lib/locale";

const HEADING = "text-site-part leading-tight font-bold tracking-tight text-balance text-ink";

/** A list with short lines in front, as in the design. */
function Dashes({ items, className, dash }: { items: string[]; className: string; dash: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item} className={`relative pl-5.5 before:absolute before:top-[0.75em] before:left-0 before:h-0.5 before:w-2.5 ${dash}`}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function Block({ block, locale }: { block: LegalBlock; locale: Locale }) {
  if (block.text) return <p className="mb-3.5">{fillBlanks(block.text, locale)}</p>;
  if (block.list) return <Dashes items={block.list} className="mb-3.5 grid gap-2.5 pt-1" dash="before:bg-line-strong" />;
  if (block.rows) return <FactRows rows={block.rows.map(([name, value]) => ({ name, value }))} />;
  if (block.link)
    return (
      <Link href={routes[block.to as keyof typeof routes]} className="inline-flex min-h-11 items-center font-semibold text-focus underline underline-offset-4">
        {block.link}
      </Link>
    );
  return <ContactRows />;
}

function Contents({ sections, className }: { sections: LegalSection[]; className: string }) {
  return sections.map((s) => (
    <a key={s.id} href={`#${s.id}`} className={`flex items-center text-site-small leading-snug text-ink-muted hover:text-ink ${className}`}>
      {s.title}
    </a>
  ));
}

/** Privacy, Terms and Delete your data: contents beside the text, or folded above it on small screens. `children` go before the sections; `parts` adds something to the section with that id. */
export async function LegalPage({ text, parts, children }: { text: LegalText; parts?: Record<string, ReactNode>; children?: ReactNode }) {
  const t = await getTranslations("Site");
  const locale = (await getLocale()) as Locale;
  return (
    <article className="mx-auto grid max-w-site-page items-start px-site-gutter pt-7 pb-14 text-site-body leading-normal text-ink site-wide:grid-cols-[17.5rem_minmax(0,var(--sc-site-legal))] site-wide:gap-x-22 site-wide:pt-14 site-wide:pb-24">
      <header className="mb-6.5 site-wide:col-span-full site-wide:mb-11">
        <h1 className="text-site-title-legal font-bold tracking-tight text-balance">{text.title}</h1>
        <p className="mt-3 max-w-170 text-site-intro leading-normal text-balance text-ink-muted">{text.intro}</p>
        <p className="mt-3 text-site-small text-ink-muted">
          {t("lastUpdated")} {legalDate(locale)}
        </p>
      </header>

      <nav aria-label={t("onThisPage")} className="sticky top-6 hidden site-wide:block">
        <p className="mb-1.5 text-site-small font-semibold">{t("onThisPage")}</p>
        <Contents sections={text.sections} className="min-h-10" />
      </nav>

      <div className="min-w-0">
        <nav aria-label={t("onThisPage")} className="mb-6.5 site-wide:hidden">
          <Disclosure look="list" title={t("onThisPage")}>
            <Contents sections={text.sections} className="min-h-11" />
          </Disclosure>
        </nav>
        {text.short && (
          <section className="mb-8.5 rounded-site-box bg-site-quiet px-5 pt-5 pb-5.5 site-wide:mb-11 site-wide:px-7.5 site-wide:pt-6.5 site-wide:pb-7">
            <h2 className="text-site-part leading-tight font-bold tracking-tight site-menu:text-[1.375rem]">{t("inShort")}</h2>
            <Dashes items={text.short} className="mt-2.5 grid gap-2.5" dash="before:bg-accent-ink" />
          </section>
        )}
        {children}
        {text.sections.map((s) => (
          <section key={s.id} id={s.id} className="mb-8.5 scroll-mt-6 site-wide:mb-11">
            <h2 className={`mb-2.5 ${HEADING}`}>{s.title}</h2>
            {s.blocks.map((block, i) => (
              <Block key={i} block={block} locale={locale} />
            ))}
            {parts?.[s.id]}
          </section>
        ))}
      </div>
    </article>
  );
}

/** A box with a line around it, above the sections: where a person asks for something. */
export function LegalBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8.5 rounded-site-box border border-line px-4.5 pt-5.5 pb-6 site-wide:mb-11 site-wide:px-8 site-wide:pt-7.5 site-wide:pb-8">
      <h2 className={`mb-4 ${HEADING}`}>{title}</h2>
      {children}
    </section>
  );
}
