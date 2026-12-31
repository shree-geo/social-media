import { beforeEach, describe, expect, it, vi } from "vitest";

import { readChoice, resolveTheme, saveChoice, THEME_KEY, THEME_SCRIPT } from "@/lib/theme";

const root = { dataset: {} as { theme?: string } };
let stored: Record<string, string> = {};

function browser(saved: string | null, deviceIsDark: boolean) {
  stored = saved === null ? {} : { [THEME_KEY]: saved };
  root.dataset = {};
  const matchMedia = () => ({ matches: deviceIsDark });
  const localStorage = { getItem: (k: string) => stored[k] ?? null, setItem: (k: string, v: string) => void (stored[k] = v) };
  vi.stubGlobal("document", { documentElement: root });
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("matchMedia", matchMedia);
  vi.stubGlobal("window", { matchMedia, dispatchEvent: () => true });
}

beforeEach(() => browser(null, false));

describe("theme", () => {
  it.each([
    [null, true, "light"], // a first visit is light, also on a dark phone
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", true, "dark"],
    ["system", false, "light"],
    ["nonsense", true, "light"],
  ])("saved %s, dark device %s: %s, and the early script agrees", (saved, deviceIsDark, expected) => {
    browser(saved, deviceIsDark);
    expect(resolveTheme(readChoice())).toBe(expected);
    new Function(THEME_SCRIPT)();
    expect(root.dataset.theme).toBe(expected);
  });

  it("remembers the choice and shows it at once", () => {
    saveChoice("dark");
    expect(stored[THEME_KEY]).toBe("dark");
    expect(root.dataset.theme).toBe("dark");
  });
});
