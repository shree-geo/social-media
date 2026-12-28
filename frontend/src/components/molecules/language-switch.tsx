"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { SWITCH_TONE } from "@/components/molecules/theme-switch";
import { cx } from "@/lib/cx";
import { LOCALE_LABEL, LOCALES, saveLocale, type Locale } from "@/lib/locale";

/** English / नेपाली. Saves the choice in a cookie and the page re-renders in that language. */
export function LanguageSwitch({ tone = "plain", className }: { tone?: keyof typeof SWITCH_TONE; className?: string }) {
  const t = useTranslations("Common");
  const current = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={t("language")} className={cx("inline-flex gap-0.5", className)}>
      {LOCALES.map((key: Locale) => {
        const pressed = current === key;
        return (
          <button
            key={key}
            type="button"
            lang={key}
            aria-pressed={pressed}
            disabled={pending}
            onClick={() => {
              saveLocale(key);
              start(() => router.refresh());
            }}
            className={cx("h-8 rounded-control transition-colors", tone === "nav" ? "px-2 text-xs font-medium" : "px-2.5 text-sm", pressed ? SWITCH_TONE[tone].on : SWITCH_TONE[tone].idle)}
          >
            {LOCALE_LABEL[key]}
          </button>
        );
      })}
    </div>
  );
}
