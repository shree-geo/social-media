// Checks the message files: every feature listed in src/i18n/namespaces.ts has a file in each language,
// every language has the same keys, no value is empty, and no file is left out of the list.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const names = [...readFileSync(join(root, "src/i18n/namespaces.ts"), "utf8").matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
names.push(...readdirSync(join(root, "locales/en/legal")).map((f) => `legal/${f.slice(0, -5)}`)); // read by src/lib/legal.ts, not listed there
const languages = readdirSync(join(root, "locales"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const problems = [];

const flatten = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === "object" && v ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]));

const keys = {};
for (const lang of languages) {
  const dir = join(root, "locales", lang);
  const present = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  for (const extra of present.filter((n) => !names.includes(n))) problems.push(`${lang}/${extra}.json is not listed in namespaces.ts`);
  for (const name of names) {
    if (!present.includes(name)) {
      problems.push(`${lang}/${name}.json is missing`);
      continue;
    }
    for (const [key, value] of flatten(JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8")))) {
      if (typeof value !== "string" || value.trim() === "") problems.push(`${lang}/${name}.json: "${key}" is empty`);
      (keys[`${name}:${key}`] ??= new Set()).add(lang);
    }
  }
}
for (const [id, langs] of Object.entries(keys)) {
  for (const lang of languages) if (!langs.has(lang)) problems.push(`${lang}: "${id.replace(":", ".json: ")}" is missing`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`locales ok: ${languages.join(", ")}; ${names.length} files; ${Object.keys(keys).length} keys`);
