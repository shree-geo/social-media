import type { Locale } from "@/lib/locale";

type Detail = Record<Locale, string> | null;

/**
 * Details of the company that only we can give, in both languages. `null` means not known yet.
 * Phone and email are not here: they are an admin setting, read with lib/site-contact.ts.
 * `npm run check:launch` fails while any of them is `null`.
 */
export const site: {
  address: Detail;
  hours: Detail;
  legal: { updated: Detail; serverCountry: Detail; refundRule: Detail; liabilityLimit: Detail; courtDistrict: Detail };
} = {
  // A row on a page is hidden while its detail is null.
  address: null,
  hours: null,
  // Blanks in the legal texts. While null, the page shows the blank in brackets, such as [COUNTRY].
  legal: { updated: null, serverCountry: null, refundRule: null, liabilityLimit: null, courtDistrict: null },
};

/** Shown before the number in a phone field. */
export const phonePrefix = "+977";
