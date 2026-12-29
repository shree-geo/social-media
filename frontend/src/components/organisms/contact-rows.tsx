"use client";

import { useLocale, useTranslations } from "next-intl";

import { FactRows } from "@/components/molecules/fact-rows";
import { brand } from "@/config/brand";
import { site } from "@/config/site";
import type { Locale } from "@/lib/locale";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

const LINK = "inline-flex min-h-6 items-center underline underline-offset-4 hover:text-ink";

/**
 * How to reach us about personal data. A detail we do not have is left out.
 * The email is the fixed privacy address, so it is in the page itself, where Meta's reviewer looks for it.
 */
export function ContactRows() {
  const t = useTranslations("Site");
  const locale = useLocale() as Locale;
  const phone = useSiteContact().data?.support_phone;
  const address = site.address?.[locale];
  return (
    <FactRows
      rows={[
        ...(phone ? [{ name: t("rowPhone"), value: <a href={`tel:+${phoneDigits(phone)}`} className={`tabular ${LINK}`}>{phone}</a> }] : []),
        { name: t("rowEmail"), value: <a href={`mailto:${brand.privacyEmail}`} className={LINK}>{brand.privacyEmail}</a> },
        ...(address ? [{ name: t("rowAddress"), value: address }] : []),
      ]}
    />
  );
}
