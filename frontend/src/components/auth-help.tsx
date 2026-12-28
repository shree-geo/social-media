"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { routes } from "@/config/routes";
import { phoneDigits, useSiteContact } from "@/lib/site-contact";

const LINK = "underline hover:opacity-100";

/** "Need help logging in?" with the support email and phone when they are set. */
export function AuthHelp() {
  const t = useTranslations("Auth");
  const { data } = useSiteContact();
  const email = data?.support_email;
  const phone = data?.support_phone;
  const tags = {
    email: () => (
      <a href={`mailto:${email}`} className={LINK}>
        {email}
      </a>
    ),
    phone: () => (
      <a href={`tel:+${phoneDigits(phone ?? "")}`} className={`tabular ${LINK}`}>
        {phone}
      </a>
    ),
    contact: (chunks: React.ReactNode) => (
      <Link href={routes.contact} className={LINK}>
        {chunks}
      </Link>
    ),
  };
  return <>{t.rich(email && phone ? "helpBoth" : email ? "helpEmail" : phone ? "helpPhone" : "helpNone", tags)}</>;
}
