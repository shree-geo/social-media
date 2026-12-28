import { getTranslations } from "next-intl/server";

import { PageHero } from "@/components/organisms/page-hero";
import { TalkBand } from "@/components/organisms/talk-band";
import { brand } from "@/config/brand";

import { FeatureGrid } from "./_components/feature-grid";
import { Promises } from "./_components/promises";

export async function generateMetadata() {
  const t = await getTranslations("Site");
  return { title: t("title_about", { brand: brand.name }), description: t("about_intro") };
}

const SECTION = "mx-auto max-w-site-page px-site-gutter py-site-section";
const HEADING = "text-site-section font-bold text-balance";

export default async function AboutPage() {
  const t = await getTranslations("Site");
  return (
    <div className="text-site-body leading-normal text-ink">
      <PageHero title={t("about_title", { brand: brand.name })}>{t("about_intro")}</PageHero>
      <section className={SECTION}>
        <h2 className={HEADING}>{t("about_oneTitle")}</h2>
        <p className="mt-3 max-w-150 text-site-intro leading-normal text-balance text-ink-muted">{t("about_oneIntro")}</p>
        <FeatureGrid />
        <p className="mt-5 text-site-small text-ink-muted">{t("about_examples")}</p>
      </section>
      <section className="bg-site-quiet">
        <div className={SECTION}>
          <h2 className={HEADING}>{t("about_promiseTitle")}</h2>
          <Promises />
        </div>
      </section>
      <TalkBand />
    </div>
  );
}
