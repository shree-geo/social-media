"use client";

import { useTranslations } from "next-intl";

import { ApiError } from "@/lib/api";

/**
 * Turns anything thrown while connecting a channel into a sentence in the screen language.
 * Server messages for codes we have no wording for are shown as sent.
 */
export function useSetupError(partner: "facebook" | "meta" = "facebook") {
  const t = useTranslations("Connect");
  return (err: unknown): string => {
    if (err instanceof ApiError) return t.has(`err_${err.code}`) ? t(`err_${err.code}`) : err.message;
    if (err instanceof Error && t.has(`err_${err.message}`)) return t(`err_${err.message}`);
    return t(partner === "meta" ? "err_generic_meta" : "err_generic_facebook");
  };
}
