import { HandHeart, Lock, MapPin, Smartphone, type LucideIcon } from "lucide-react";

import { getTranslations } from "next-intl/server";

import { ContactBand, PageIntro } from "@/components/site";
import { brand } from "@/config/brand";

export async function generateMetadata() {
  const t = await getTranslations("Site");
  return { title: t("title_about", { brand: brand.name }) };
}

const VALUES: { icon: LucideIcon; key: string }[] = [
  { icon: MapPin, key: "val1" },
  { icon: Smartphone, key: "val2" },
  { icon: HandHeart, key: "val3" },
  { icon: Lock, key: "val4" },
];

export default async function AboutPage() {
  const t = await getTranslations("Site");
  return (
    <>
      <PageIntro eyebrow={t("about_eyebrow")} title={t("about_title")}>
        {t("about_intro")}
      </PageIntro>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold text-ink">{t("about_why", { brand: brand.name })}</h2>
          <div className="mt-4 grid gap-4 text-lg text-ink-muted">
            <p>{t("about_p1")}</p>
            <p>{t("about_p2", { brand: brand.name })}</p>
          </div>
        </div>
        <blockquote className="self-start rounded-panel bg-nav p-8 text-nav-ink">
          <p className="text-2xl leading-snug font-semibold">{brand.statement}</p>
          <p className="mt-3 text-lg text-nav-ink-muted">{brand.statementNe}</p>
        </blockquote>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold text-ink">{t("about_care")}</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(({ icon: Icon, key }) => (
              <li key={key}>
                <span className="grid size-11 place-items-center rounded-control bg-primary-soft text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 font-semibold text-ink">{t(`${key}_title`)}</h3>
                <p className="mt-1.5 text-ink-muted">{t(`${key}_text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ContactBand />
    </>
  );
}
