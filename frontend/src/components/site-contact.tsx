"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { routes } from "@/config/routes";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

const LINK = "text-primary underline";

/** Inline "email … or call …" for sentences; falls back to the contact page when nothing is set. */
export function ReachUs({ linkClassName = LINK }: { linkClassName?: string }) {
  const t = useTranslations("Site");
  const { data } = useSiteContact();
  const email = data?.support_email;
  const phone = data?.support_phone;
  const emailLink = email && (
    <a href={`mailto:${email}`} className={linkClassName}>
      {email}
    </a>
  );
  const phoneLink = phone && (
    <a href={`tel:+${phoneDigits(phone)}`} className={`tabular ${linkClassName}`}>
      {phone}
    </a>
  );
  if (emailLink && phoneLink) return <>{t.rich("reachBoth", { email: () => emailLink, phone: () => phoneLink })}</>;
  if (emailLink) return <>{t.rich("reachEmail", { email: () => emailLink })}</>;
  if (phoneLink) return <>{t.rich("reachPhone", { phone: () => phoneLink })}</>;
  return (
    <>
      {t.rich("reachPage", {
        link: (c) => (
          <Link href={routes.contact} className={linkClassName}>
            {c}
          </Link>
        ),
      })}
    </>
  );
}
