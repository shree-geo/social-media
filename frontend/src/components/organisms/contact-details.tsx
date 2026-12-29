"use client";

import { useLocale, useTranslations } from "next-intl";

import { InfoRow } from "@/components/molecules/info-row";
import { site } from "@/config/site";
import type { Locale } from "@/lib/locale";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

const LINK = "underline-offset-4 hover:underline";

/** Phone, WhatsApp, email and office in one row on the contact page. A detail we do not have is left out. */
export function ContactDetails() {
  const t = useTranslations("Site");
  const locale = useLocale() as Locale;
  const { data, isPending } = useSiteContact();
  if (isPending) return <div className="h-46 site-menu:h-13" aria-hidden />;
  const phone = data?.support_phone;
  const email = data?.support_email;
  const address = site.address?.[locale];
  if (!phone && !email && !address) return <p className="text-site-intro leading-normal text-ink-muted">{t("contact_soon")}</p>;
  return (
    <dl className="grid gap-4.5 site-menu:grid-cols-2 site-menu:gap-x-6 site-menu:gap-y-6.5 site-wide:grid-cols-4 site-wide:gap-8">
      {phone && (
        <InfoRow label={t("rowPhone")} note={site.hours?.[locale]}>
          <a href={`tel:+${phoneDigits(phone)}`} className={`tabular ${LINK}`}>
            {phone}
          </a>
        </InfoRow>
      )}
      {phone && (
        <InfoRow label="WhatsApp">
          <a href={`https://wa.me/${phoneDigits(phone)}`} className={`tabular ${LINK}`}>
            {phone}
          </a>
        </InfoRow>
      )}
      {email && (
        <InfoRow label={t("rowEmail")}>
          <a href={`mailto:${email}`} className={LINK}>
            {email}
          </a>
        </InfoRow>
      )}
      {address && <InfoRow label={t("contact_office")}>{address}</InfoRow>}
    </dl>
  );
}
