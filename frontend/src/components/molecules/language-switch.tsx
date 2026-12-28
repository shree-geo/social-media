"use client";

import { Check, ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { SWITCH_TONE } from "@/components/molecules/theme-switch";
import { cx } from "@/lib/cx";
import { announceLocale, LOCALE_LABEL, LOCALE_SHORT, LOCALES, saveLocale, type Locale } from "@/lib/locale";

/** The language now, and a setter that saves it in a cookie and draws the same page again in that language. */
function useLanguage() {
  const current = useLocale() as Locale;
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (next: Locale) => {
    saveLocale(next);
    announceLocale();
    start(() => router.refresh());
  };
  return { current, pending, choose };
}

/** English / नेपाली side by side: the app and admin. */
export function LanguageSwitch({ tone = "plain", className }: { tone?: keyof typeof SWITCH_TONE; className?: string }) {
  const t = useTranslations("Common");
  const { current, pending, choose } = useLanguage();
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
            onClick={() => choose(key)}
            className={cx("h-8 rounded-control transition-colors", tone === "nav" ? "px-2 text-xs font-medium" : "px-2.5 text-sm", pressed ? SWITCH_TONE[tone].on : SWITCH_TONE[tone].idle)}
          >
            {LOCALE_LABEL[key]}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Globe button that opens the list of languages: the website and log in pages. It does not use `menu.tsx`,
 * because that library would add 23 KB of script to every public page for two buttons.
 */
export function LanguageMenu({ className }: { className?: string }) {
  const t = useTranslations("Common");
  const { current, pending, choose } = useLanguage();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={box} className={cx("relative inline-flex", className)}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-busy={pending}
        onClick={() => setOpen((was) => !was)}
        className="group inline-flex min-h-11 items-center gap-1.5 rounded-site-control px-1.5 text-site-small font-semibold text-ink transition-colors hover:bg-site-quiet aria-expanded:bg-site-quiet min-[24rem]:px-2.5"
      >
        <Globe className="size-5" aria-hidden />
        {LOCALE_SHORT[current]}
        <span className="sr-only">{t("changeLanguage")}</span>
        <ChevronDown className="size-4 transition-transform group-aria-expanded:rotate-180" aria-hidden />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-menu mt-2 grid w-46 gap-0.5 rounded-site-control border border-line bg-surface p-1.5 shadow-lg">
          {LOCALES.map((key) => (
            <button
              key={key}
              type="button"
              lang={key}
              aria-pressed={current === key}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
                if (key !== current) choose(key);
              }}
              className="flex min-h-11 items-center justify-between rounded-control px-3 text-site-small font-semibold text-ink hover:bg-sunken aria-pressed:bg-sunken"
            >
              {LOCALE_LABEL[key]}
              {current === key && <Check className="size-5 text-accent-ink" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
