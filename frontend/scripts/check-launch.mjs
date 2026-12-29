// Run before a release, not on every build: lists the details of the company that are still missing.
// With the address of a running site it also checks the phone and email set in the admin console:
//   npm run check:launch -- https://example.com
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { site } from "../src/config/site.ts";

const root = new URL("..", import.meta.url).pathname;
const problems = [];

const { legal, ...details } = site;
for (const [name, value] of Object.entries({ ...details, ...legal })) {
  if (!value?.en || !value?.ne) problems.push(`src/config/site.ts: "${name}" is not filled in`);
}
for (const file of readdirSync(join(root, "locales"), { recursive: true }).filter((f) => f.endsWith(".json"))) {
  for (const [blank] of readFileSync(join(root, "locales", file), "utf8").matchAll(/\[[A-Z][A-Z ]+\]/g)) problems.push(`locales/${file}: ${blank} is still in the text`);
}
const address = process.argv[2];
if (address) {
  const contact = await (await fetch(new URL("/api/v1/public/site", address))).json();
  for (const key of ["support_phone", "support_email"]) if (!contact[key]) problems.push(`admin console, Settings: ${key} is empty`);
} else {
  console.log("Phone and email are not checked: give the address of the site to check them.");
}
if (problems.length) {
  console.error(`Not ready:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Ready: every detail is filled in.");
