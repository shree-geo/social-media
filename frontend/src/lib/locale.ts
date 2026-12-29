export const LOCALES = ["en", "ne"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "locale";

/** Each language is named in its own script, so a person can find theirs. */
export const LOCALE_LABEL: Record<Locale, string> = { en: "English", ne: "नेपाली" };

/** For the website header, where there is no room for the full name. */
export const LOCALE_SHORT: Record<Locale, string> = { en: "EN", ne: "ने" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Saves the language for a year. It is not a secret, so the browser can set it itself. */
export function saveLocale(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/** For the few parts that read the cookie themselves: tells them that the language changed. */
const CHANGED = "localechange";
export const announceLocale = () => window.dispatchEvent(new Event(CHANGED));
export function onLocaleChange(run: () => void): () => void {
  window.addEventListener(CHANGED, run);
  return () => window.removeEventListener(CHANGED, run);
}
