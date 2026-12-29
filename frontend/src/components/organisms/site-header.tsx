import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { HomeLink } from "@/components/molecules/home-link";
import { LanguageMenu } from "@/components/molecules/language-switch";
import { homeSections, routes } from "@/config/routes";

/** Top of every public page. The three links go to parts of the home page; a phone shows only the language and Log in. */
export async function SiteHeader() {
  const t = await getTranslations("Site");
  return (
    <header className="mx-auto flex w-full max-w-site-page items-center justify-between gap-1 px-site-gutter py-3.5 text-site-small font-semibold text-ink site-wide:gap-7 site-wide:py-5">
      <HomeLink />
      <div className="flex items-center gap-1 min-[24rem]:gap-2 site-wide:gap-6">
        <nav aria-label={t("siteNav")} className="hidden items-center gap-4 site-split:flex site-wide:gap-6">
          <Link href={homeSections.sale} className="inline-flex min-h-11 items-center hover:underline">{t("navSale")}</Link>
          <Link href={homeSections.staff} className="inline-flex min-h-11 items-center hover:underline">{t("navStaff")}</Link>
          <Link href={homeSections.questions} className="inline-flex min-h-11 items-center hover:underline">{t("navQuestions")}</Link>
        </nav>
        <LanguageMenu />
        <Link
          href={routes.login}
          className="inline-flex min-h-11 items-center rounded-site-control border border-line-strong px-3 whitespace-nowrap transition-colors hover:bg-site-quiet min-[24rem]:px-3.5 site-menu:px-4.5"
        >
          {t("login")}
        </Link>
      </div>
    </header>
  );
}
