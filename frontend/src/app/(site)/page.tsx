import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { buttonClass } from "@/components/atoms/button";
import { TalkBand } from "@/components/organisms/talk-band";
import { brand } from "@/config/brand";
import { homeSections, routes } from "@/config/routes";

import { HeroRing } from "./_components/hero-ring";
import { OneSale } from "./_components/one-sale";
import { Questions } from "./_components/questions";
import { StaffAccess } from "./_components/staff-access";

export async function generateMetadata() {
  const t = await getTranslations("Site");
  return { title: t("title_home", { brand: brand.name }), description: t("home_lead", { brand: brand.name }) };
}

/** `/#sale` in config/routes.ts is `sale` here. */
const idOf = (address: string) => address.split("#")[1];

const WIDTH = "mx-auto max-w-site-page px-site-gutter";

export default async function HomePage() {
  const t = await getTranslations("Site");
  return (
    <div className="text-site-body leading-normal text-ink">
      <section className={`${WIDTH} grid items-center gap-x-10 gap-y-7.5 pt-5 pb-10 site-wide:grid-cols-[33.75rem_minmax(0,1fr)] site-wide:pb-14`}>
        <div>
          <h1 className="text-site-title font-semibold">
            <span className="block">{t("home_title1")}</span> <span className="block">{t("home_title2")}</span> <span className="block">{t("home_title3")}</span>
          </h1>
          <p className="mt-4 mb-6 max-w-130 text-site-intro leading-normal site-wide:mt-4.5 site-wide:mb-7">{t("home_lead", { brand: brand.name })}</p>
          <div className="flex flex-wrap gap-3">
            <Link href={routes.contact} className={buttonClass("primary", "site")}>
              {t("talkToUs")}
            </Link>
            <a href={`#${idOf(homeSections.sale)}`} className={buttonClass("outline", "site")}>
              {t("home_seeHow")}
            </a>
          </div>
        </div>
        <HeroRing />
      </section>
      <div className={WIDTH}>
        <OneSale id={idOf(homeSections.sale)} />
      </div>
      <section id={idOf(homeSections.staff)} className="bg-site-quiet">
        <div className={`${WIDTH} py-site-section`}>
          <h2 className="text-site-section font-semibold">{t("staff_title")}</h2>
          <p className="mt-2 max-w-150 text-site-intro leading-normal text-balance text-ink-muted site-wide:mt-3">{t("staff_intro")}</p>
          <StaffAccess />
        </div>
      </section>
      <section id={idOf(homeSections.questions)}>
        <Questions />
      </section>
      <TalkBand />
    </div>
  );
}
