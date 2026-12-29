"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";

import { routes } from "@/config/routes";

/** Under the footer of the home page, as in the design: its names and amounts are made up. About says it beside its boxes. */
export function ExamplesNote() {
  const t = useTranslations("Site");
  if (usePathname() !== routes.home) return null;
  return <p className="mx-auto max-w-site-page px-site-gutter pb-8 text-site-small text-ink-muted">{t("examples")}</p>;
}
