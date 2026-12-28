"use client";

import { useSyncExternalStore } from "react";

import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "@/lib/locale";

/**
 * Words for the crash screens and toasts that sit outside the language scope (they cannot load message files, and
 * must keep working when the app itself is broken). Only the language cookie is read.
 */
const WORDS = {
  en: {
    title: "Something went wrong",
    body: "This page could not be shown. Try again in a moment.",
    appBody: "The app could not start. Try again in a moment.",
    home: "Go to the home page",
    retry: "Try again",
    reference: "Reference",
    notifications: "Notifications",
    dismiss: "Dismiss",
  },
  ne: {
    title: "केही गडबड भयो",
    body: "यो पृष्ठ देखाउन सकिएन। केही क्षणपछि फेरि प्रयास गर्नुहोस्।",
    appBody: "एप सुरु हुन सकेन। केही क्षणपछि फेरि प्रयास गर्नुहोस्।",
    home: "गृहपृष्ठमा जानुहोस्",
    retry: "फेरि प्रयास गर्नुहोस्",
    reference: "सन्दर्भ",
    notifications: "सूचनाहरू",
    dismiss: "हटाउनुहोस्",
  },
} satisfies Record<Locale, Record<string, string>>;

function readLocale(): Locale {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`));
  return match && isLocale(match[1]) ? match[1] : DEFAULT_LOCALE;
}

export function useErrorWords() {
  const locale = useSyncExternalStore(
    () => () => undefined,
    readLocale,
    () => DEFAULT_LOCALE,
  );
  return WORDS[locale];
}
