import { useTranslations } from "next-intl";
import Link from "next/link";

import { BrandLogo } from "@/components/atoms/brand-logo";
import { brand } from "@/config/brand";
import { routes } from "@/config/routes";

/** The logo at the top of a website, log in or message page: goes to the home page. */
export function HomeLink() {
  const t = useTranslations("Common");
  return (
    <Link href={routes.home} aria-label={t("brandHome", { brand: brand.name })} className="inline-flex min-h-11 items-center rounded-site-control">
      <BrandLogo />
    </Link>
  );
}
