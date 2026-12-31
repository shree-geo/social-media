import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { NAMESPACES } from "@/i18n/namespaces";
import { DEFAULT_LOCALE, isLocale, type Locale, LOCALE_COOKIE } from "@/lib/locale";

type Messages = { [key: string]: string | Messages };

/** English is the base, so anything not yet translated shows in English instead of a missing key. */
function merge(base: Messages, over: Messages): Messages {
  const out: Messages = { ...base };
  for (const [key, value] of Object.entries(over)) {
    const current = out[key];
    out[key] = typeof value === "object" && typeof current === "object" ? merge(current, value) : value;
  }
  return out;
}

/** All the feature files of one language, joined into one set of messages. */
async function load(locale: Locale): Promise<Messages> {
  const files = await Promise.all(NAMESPACES.map(async (name) => (await import(`../../locales/${locale}/${name}.json`)).default as Messages));
  return Object.assign({}, ...files);
}

export default getRequestConfig(async () => {
  const store = await cookies();
  const saved = store.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;
  const en = await load(DEFAULT_LOCALE);
  return { locale, messages: locale === DEFAULT_LOCALE ? en : merge(en, await load(locale)) };
});
