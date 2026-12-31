"use client";

import { useSyncExternalStore } from "react";

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, onLocaleChange, type Locale } from "@/lib/locale";

/**
 * Words for the crash screens and toasts that sit outside the language scope (they cannot load message files, and
 * must keep working when the app itself is broken). Only the language cookie is read.
 */
export const WORDS = {
  en: {
    title: "Something went wrong",
    body: "It is not your fault. Wait a minute, then try again.",
    appBody: "The app could not start. Try again in a moment.",
    retry: "Try again",
    reference: "Reference",
    notifications: "Notifications",
    dismiss: "Dismiss",
    common: { brandHome: "{brand} home", changeLanguage: "Change language", darkMode: "Dark mode" },
  },
  ne: {
    title: "केही बिग्रियो",
    body: "तपाईंको गल्ती होइन। एक मिनेट पर्खेर फेरि प्रयास गर्नुहोस्।",
    appBody: "एप सुरु हुन सकेन। केही क्षणपछि फेरि प्रयास गर्नुहोस्।",
    retry: "फेरि प्रयास गर्नुहोस्",
    reference: "सन्दर्भ",
    notifications: "सूचनाहरू",
    dismiss: "हटाउनुहोस्",
    common: { brandHome: "{brand} गृहपृष्ठ", changeLanguage: "भाषा बदल्नुहोस्", darkMode: "अँध्यारो मोड" },
  },
} satisfies Record<Locale, Record<string, string | Record<string, string>>>;

function readLocale(): Locale {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`));
  return match && isLocale(match[1]) ? match[1] : DEFAULT_LOCALE;
}

export function useErrorWords() {
  const locale = useSyncExternalStore(
    onLocaleChange,
    readLocale,
    () => DEFAULT_LOCALE,
  );
  return { locale, ...WORDS[locale] };
}
