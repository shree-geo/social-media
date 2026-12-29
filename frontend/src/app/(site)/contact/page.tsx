import { getTranslations } from "next-intl/server";

import { CallButton } from "@/components/organisms/call-button";
import { ContactDetails } from "@/components/organisms/contact-details";
import { PageHero } from "@/components/organisms/page-hero";
import { WhatsAppButton } from "@/components/organisms/whatsapp-button";
import { brand } from "@/config/brand";
import { features } from "@/config/features";

import { ContactFormLive } from "./_components/contact-form-live";
import { NextSteps } from "./_components/next-steps";

export async function generateMetadata() {
  const t = await getTranslations("Site");
  return { title: t("title_contact", { brand: brand.name }), description: t("contact_intro") };
}

const SECTION = "mx-auto max-w-site-page px-site-gutter py-site-section";

export default async function ContactPage() {
  const t = await getTranslations("Site");
  return (
    <div className="text-site-body leading-normal text-ink">
      <PageHero title={t("contact_title")}>{t("contact_intro")}</PageHero>
      <section className={SECTION}>
        <ContactDetails />
        {features.contactForm ? (
          <div className="mt-8 border-t border-line pt-8 site-wide:mt-11 site-wide:pt-11">
            <h2 className="text-site-part leading-tight font-bold">{t("contact_write")}</h2>
            <p className="mt-1.5 mb-7 max-w-150 text-site-intro leading-normal text-balance text-ink-muted">{t("contact_writeIntro")}</p>
            <ContactFormLive />
          </div>
        ) : (
          // The height is kept while the phone number loads, so the page does not jump.
          <div className="mt-8 flex min-h-31 flex-wrap content-start gap-3 site-phone:min-h-site-control">
            <CallButton />
            <WhatsAppButton variant="outline" />
          </div>
        )}
      </section>
      <section className="border-t border-line">
        <div className={SECTION}>
          <h2 className="text-site-section font-bold">{t("next_title")}</h2>
          <NextSteps />
        </div>
      </section>
    </div>
  );
}
