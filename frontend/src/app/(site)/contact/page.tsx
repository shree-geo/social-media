import { getTranslations } from "next-intl/server";

import { PageIntro } from "@/components/site";
import { ContactCards } from "@/components/site-contact";
import { brand } from "@/config/brand";

export async function generateMetadata() {
  const t = await getTranslations("Site");
  return { title: t("title_contact", { brand: brand.name }) };
}

export default async function ContactPage() {
  const t = await getTranslations("Site");
  const next = [t("next1"), t("next2"), t("next3")];
  return (
    <>
      <PageIntro eyebrow={t("contact_eyebrow")} title={t("contact_title")}>
        {t("contact_intro", { brand: brand.name })}
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <ContactCards />

        <div className="mt-12 grid gap-8 rounded-panel border border-line bg-surface p-6 sm:p-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t("contact_starting", { brand: brand.name })}</h2>
            <p className="mt-2 text-ink-muted">{t("contact_noForm")}</p>
          </div>
          <ol className="grid gap-4">
            {next.map((text, i) => (
              <li key={text} className="flex items-start gap-4">
                <span className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-primary">
                  {i + 1}
                </span>
                <span className="pt-1 text-ink">{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
