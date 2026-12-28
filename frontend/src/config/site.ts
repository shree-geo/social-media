import type { Locale } from "@/lib/locale";

type Detail = Record<Locale, string> | null;

/**
 * Office address and opening hours, in both languages. `null` means not known yet, and its row is hidden.
 * Phone and email are not here: they are an admin setting, read with lib/site-contact.ts.
 */
export const site: { address: Detail; hours: Detail } = {
  address: null,
  hours: null,
};

/** Shown before the number in a phone field. */
export const phonePrefix = "+977";
