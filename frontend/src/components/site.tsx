import { Menu } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { LanguageSwitch } from "@/components/molecules/language-switch";
import { ThemeSwitch } from "@/components/molecules/theme-switch";
import { ContactLine } from "@/components/site-contact";
import { brand } from "@/config/brand";

/** Public website (home, about, contact, legal): header, footer and shared building blocks. */

const NAV = [
  { href: "/", label: "navHome" },
  { href: "/about", label: "navAbout" },
  { href: "/contact", label: "navContact" },
] as const;

const BUTTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 font-semibold transition-colors";
export const PRIMARY_BUTTON = `${BUTTON} bg-primary text-on-primary hover:bg-primary-hover`;
export const SECONDARY_BUTTON = `${BUTTON} border border-line-strong bg-surface text-ink hover:bg-sunken`;
/** On brand-colored bands. Coral is kept for "someone is waiting", never for buttons. */
export const ON_BRAND_BUTTON = `${BUTTON} bg-surface text-primary hover:bg-primary-soft`;

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-ink">
      <BrandMark className="size-9" />
      {brand.name}
    </Link>
  );
}

async function SiteHeader() {
  const t = await getTranslations("Site");
  return (
    <header className="sticky top-0 z-sticky border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label={t("siteNav")} className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-control px-3 py-2 text-ink-muted hover:bg-sunken hover:text-ink">
              {t(item.label)}
            </Link>
          ))}
          <ThemeSwitch className="ml-2" />
          <LanguageSwitch className="ml-2" />
          <Link href="/login" className={`${PRIMARY_BUTTON} ml-3 min-h-10 px-4`}>
            {t("login")}
          </Link>
        </nav>
        {/* Phone menu without JavaScript. */}
        <details className="group relative md:hidden">
          <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-control text-ink hover:bg-sunken [&::-webkit-details-marker]:hidden">
            <Menu className="size-6" aria-hidden />
            <span className="sr-only">{t("menu")}</span>
          </summary>
          <nav
            aria-label={t("siteNav")}
            className="absolute right-0 mt-2 grid w-56 gap-1 rounded-panel border border-line bg-surface p-2 shadow-lg"
          >
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-control px-3 py-2.5 text-ink hover:bg-sunken">
                {t(item.label)}
              </Link>
            ))}
            <LanguageSwitch className="px-1 py-1" />
            <Link href="/login" className={`${PRIMARY_BUTTON} mt-1`}>
              {t("login")}
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

async function SiteFooter() {
  const t = await getTranslations("Site");
  const columns = [
    {
      title: t("colProduct"),
      links: [
        { href: "/", label: t("navHome") },
        { href: "/login", label: t("login") },
      ],
    },
    {
      title: t("colCompany"),
      links: [
        { href: "/about", label: t("navAbout") },
        { href: "/contact", label: t("navContact") },
      ],
    },
    {
      title: t("colLegal"),
      links: [
        { href: "/privacy", label: t("privacy") },
        { href: "/terms", label: t("terms") },
        { href: "/data-deletion", label: t("dataDeletion") },
      ],
    },
  ];
  return (
    <footer className="bg-nav text-nav-ink">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2 text-lg font-semibold">
            <BrandMark className="size-8 ring-1 ring-nav-line" />
            {brand.name}
          </p>
          <p className="mt-2 max-w-xs text-nav-ink-muted">{brand.statement}</p>
          <p className="mt-1 text-nav-ink-muted">{brand.statementNe}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <p className="text-sm font-semibold text-nav-marker">{col.title}</p>
            <ul className="mt-3 grid gap-2">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-nav-ink-muted hover:text-nav-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-nav-line">
        <p className="mx-auto max-w-6xl px-4 py-5 text-sm text-nav-ink-muted sm:px-6">
          © {brand.name}
          <ContactLine />
        </p>
      </div>
    </footer>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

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
        <Link href="/contact" className={ON_BRAND_BUTTON}>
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
