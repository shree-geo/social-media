import { describe, expect, it, vi } from "vitest";

import { DEFAULT_LOCALE, isLocale, saveLocale } from "@/lib/locale";

describe("language", () => {
  it("is English unless a known language is saved", () => {
    expect(DEFAULT_LOCALE).toBe("en");
    expect(["en", "ne", "fr", "", undefined].map(isLocale)).toEqual([true, true, false, false, false]);
  });

  it("is saved for a year, for the whole site, in the `locale` cookie", () => {
    const page = { cookie: "" };
    vi.stubGlobal("document", page);
    saveLocale("ne");
    expect(page.cookie).toBe("locale=ne; path=/; max-age=31536000; samesite=lax");
  });
});
