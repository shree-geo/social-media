"use client";

import { useTranslations } from "next-intl";

import { buttonClass } from "@/components/atoms/button";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

/** Calls us. Not shown until a support phone is set in the admin settings. */
export function CallButton() {
  const t = useTranslations("Site");
  const phone = useSiteContact().data?.support_phone;
  if (!phone) return null;
  return (
    <a href={`tel:+${phoneDigits(phone)}`} className={buttonClass("primary", "site")}>
      {t("callUs")}
    </a>
  );
}
