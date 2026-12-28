import { brand } from "@/config/brand";
import { site } from "@/config/site";
import type { Locale } from "@/lib/locale";

/** One part of a legal section. The kinds follow the text files in `locales/<language>/legal/`. */
export type LegalBlock = {
  text?: string;
  list?: string[];
  /** Name and explanation, side by side. */
  rows?: string[][];
  /** A link; `to` is a name in config/routes.ts. */
  link?: string;
  to?: string;
  /** Our phone, email and address. */
  contact?: string;
};
export type LegalSection = { id: string; title: string; blocks: LegalBlock[] };
export type LegalText = { title: string; intro: string; short?: string[]; sections: LegalSection[] };

export const LEGAL_PAGES = ["privacy", "terms", "deletion"] as const;
export type LegalName = (typeof LEGAL_PAGES)[number];

/** What each `{name}` in a legal text stands for, and the bracket shown while we do not know it. */
const BLANKS: Record<string, (locale: Locale) => string> = {
  company: () => brand.operator,
  address: (l) => site.address?.[l] ?? "[YOUR ADDRESS]",
  serverCountry: (l) => site.legal.serverCountry?.[l] ?? "[COUNTRY]",
  refundRule: (l) => site.legal.refundRule?.[l] ?? "[YOUR REFUND RULE]",
  liabilityLimit: (l) => site.legal.liabilityLimit?.[l] ?? "[LIMIT]",
  courtDistrict: (l) => site.legal.courtDistrict?.[l] ?? "[DISTRICT]",
};

export function fillBlanks(text: string, locale: Locale): string {
  return text.replace(/\{(\w+)\}/g, (all, name: string) => BLANKS[name]?.(locale) ?? all);
}

export const legalDate = (locale: Locale) => site.legal.updated?.[locale] ?? "[DATE]";

/** The text of one legal page. It is read here and not with the other messages, so only its own page carries it. */
export async function loadLegal(name: LegalName, locale: Locale): Promise<LegalText> {
  return (await import(`../../locales/${locale}/legal/${name}.json`)).default;
}
