import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { BrandLogo } from "@/components/atoms/brand-logo";
import { DarkSwitch } from "@/components/molecules/theme-switch";
import { ExamplesNote } from "@/components/organisms/examples-note";
import { routes } from "@/config/routes";

/** Bottom of every public page. On a phone the links go under the logo and the light/dark switch. */
export async function SiteFooter() {
  const t = await getTranslations("Site");
  const links = [
    { href: routes.about, label: t("footAbout") },
    { href: routes.contact, label: t("footContact") },
    { href: routes.privacy, label: t("footPrivacy") },
    { href: routes.terms, label: t("footTerms") },
    { href: routes.dataDeletion, label: t("footDeletion") },
  ];
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-site-page flex-wrap items-center gap-x-7 gap-y-1 px-site-gutter pt-7 pb-3 text-site-small text-ink site-menu:min-h-26 site-menu:py-4">
        <BrandLogo className="mr-auto" />
        <nav aria-label={t("footNav")} className="order-last basis-full site-menu:order-none site-menu:basis-auto">
          <ul className="flex flex-wrap gap-x-6 site-menu:gap-x-7">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="inline-flex min-h-11 items-center hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <DarkSwitch />
      </div>
      <ExamplesNote />
    </footer>
  );
}
