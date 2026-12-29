import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { routes } from "@/config/routes";
import { fillBlanks, LEGAL_PAGES, type LegalName, type LegalText, loadLegal } from "@/lib/legal";
import { LOCALES } from "@/lib/locale";

const COPY = join(import.meta.dirname, "../../../.claude/plans/website-assets/copy/copy.json");
const PAGE: Record<LegalName, string> = { privacy: "Privacy", terms: "Terms", deletion: "Delete" };
/** The blanks as the approved copy writes them. */
const BRACKET: Record<string, string> = { company: "[COMPANY NAME]", address: "[YOUR ADDRESS]", serverCountry: "[COUNTRY]", refundRule: "[YOUR REFUND RULE]", liabilityLimit: "[LIMIT]", courtDistrict: "[DISTRICT]" };

/** Lines added after the copy was approved, for the website's forms: the last ones of these two parts of the privacy policy. */
const ADDED_LATER: Partial<Record<LegalName, { section: string; list?: number; rows?: number }[]>> = {
  privacy: [
    { section: "what-we-keep", list: 2 },
    { section: "how-long-we-keep-it", rows: 2 },
  ],
};
const asApproved = (name: LegalName, text: LegalText): LegalText => ({
  ...text,
  sections: text.sections.map((s) => {
    const added = ADDED_LATER[name]?.find((a) => a.section === s.id);
    if (!added) return s;
    return { ...s, blocks: s.blocks.map((b) => ({ ...b, list: b.list?.slice(0, b.list.length - (added.list ?? 0)), rows: b.rows?.slice(0, b.rows.length - (added.rows ?? 0)) })) };
  }),
});

/** Every sentence of a page, in reading order. */
const sentences = (t: LegalText) => [
  t.title,
  t.intro,
  ...(t.short ?? []),
  ...t.sections.flatMap((s) => [s.title, ...s.blocks.flatMap((b) => [b.text, ...(b.list ?? []), ...(b.rows ?? []).flat(), b.link].filter((x) => x !== undefined))]),
];
/** The same page without its words: what must be equal in every language. */
const shape = (t: LegalText) => ({
  short: t.short?.length,
  sections: t.sections.map((s) => [s.id, s.blocks.map((b) => [Object.keys(b), b.list?.length, b.rows?.length, b.to])]),
});

describe.each(LEGAL_PAGES)("%s", (name) => {
  it("has the same parts in every language", async () => {
    const [first, ...rest] = await Promise.all(LOCALES.map((l) => loadLegal(name, l)));
    for (const other of rest) expect(shape(other)).toEqual(shape(first));
  });

  it("has no empty sentence, a known blank everywhere, and links that exist", async () => {
    for (const locale of LOCALES) {
      const text = await loadLegal(name, locale);
      for (const s of sentences(text)) {
        expect(s.trim()).not.toBe("");
        expect(fillBlanks(s, locale)).not.toMatch(/[{}]/);
      }
      for (const { to } of text.sections.flatMap((s) => s.blocks)) if (to) expect(routes).toHaveProperty(to);
    }
  });

  // The approved copy is on the owner's computer, not in git, so this cannot run in CI.
  it.skipIf(!existsSync(COPY))("says exactly what the approved copy says, in the same order", async () => {
    const page = JSON.parse(readFileSync(COPY, "utf8")).pages[PAGE[name]] as Record<string, string>[];
    for (const locale of LOCALES) {
      const approved = page.map((x) => x[locale]);
      let at = -1;
      for (const s of sentences(asApproved(name, await loadLegal(name, locale)))) {
        const wanted = s.replace(/\{(\w+)\}/g, (_, blank: string) => BRACKET[blank]);
        const next = approved.indexOf(wanted, at + 1);
        expect(next, wanted).toBeGreaterThan(at);
        at = next;
      }
    }
  });
});
