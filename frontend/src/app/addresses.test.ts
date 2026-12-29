import { readdirSync } from "node:fs";
import { join } from "node:path";

import { expect, it } from "vitest";

import { routes } from "@/config/routes";

/** Every page address under a folder. Groups `(x)` and the language folder `[locale]` are not part of an address. */
function addresses(dir: string, at = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "page.tsx") return [at || "/"];
    if (!entry.isDirectory() || entry.name.startsWith("_")) return [];
    const hidden = /^\(.*\)$/.test(entry.name) || entry.name === "[locale]";
    return addresses(join(dir, entry.name), hidden ? at : `${at}/${entry.name}`);
  });
}

const all = addresses(import.meta.dirname);

it.each([
  ["public pages; Meta holds /privacy, /terms and /data-deletion", ["/", "/about", "/contact", "/privacy", "/terms", "/data-deletion"]],
  ["log in pages; sent emails link to them", ["/login", "/forgot-password", "/reset-password", "/set-password", "/change-password", "/verify-email"]],
  ["admin sign-in", ["/admin/login", "/admin/forgot-password", "/admin/reset-password", "/admin/set-password", "/admin/change-password"]],
  ["where a log in lands", ["/dashboard", "/admin/overview", "/admin/account"]],
])("keeps the addresses of %s", (_, expected) => {
  expect(all).toEqual(expect.arrayContaining(expected));
});

it("has a page for every address in config/routes.ts", () => {
  expect(all).toEqual(expect.arrayContaining(Object.values(routes)));
});

it("has no two pages at one address", () => {
  expect(all.filter((a, i) => all.indexOf(a) !== i)).toEqual([]);
});
