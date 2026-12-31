"use client";

import { useTranslations } from "next-intl";

import { buttonClass, type ButtonVariant } from "@/components/atoms/button";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

/** Opens a WhatsApp chat with us. Not shown until a support phone is set in the admin settings. */
export function WhatsAppButton({ variant }: { variant: ButtonVariant }) {
  const t = useTranslations("Site");
  const phone = useSiteContact().data?.support_phone;
  if (!phone) return null;
  return (
    <a href={`https://wa.me/${phoneDigits(phone)}`} className={buttonClass(variant, "site")}>
      {t("whatsappUs")}
    </a>
  );
}
