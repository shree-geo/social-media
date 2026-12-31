#!/usr/bin/env node
/**
 * Writes backend/app/services/brand_colors.py from the light theme in src/styles/theme.css, so the
 * emails and invoice PDFs use the same colours as the app and no hex is typed twice.
 * Run: npm run brand:backend. With --check it only compares and exits 1 if the file is out of date.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const css = readFileSync(at("../src/styles/theme.css"), "utf8");
const block = css.slice(css.indexOf(":root {"), css.indexOf("/* 2. Dark theme"));
const vars = {};
for (const m of block.matchAll(/--(sc-[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();

function hex(name) {
  let v = vars[name];
  for (let i = 0; i < 5 && v?.startsWith("var("); i++) v = vars[v.slice(6, -1)];
  if (!/^#[0-9a-f]{6}$/i.test(v ?? "")) throw new Error(`--${name} is not a plain hex colour (got "${v}")`);
  return v.toLowerCase();
}

// Python name -> theme token. Add a row here when a backend document needs another colour.
const MAP = {
  INK: "sc-ink",
  MUTED: "sc-ink-muted",
  SUBTLE: "sc-ink-subtle",
  PRIMARY: "sc-primary",
  PRIMARY_SOFT: "sc-primary-soft",
  ON_PRIMARY: "sc-on-primary",
  LINE: "sc-line",
  PAPER: "sc-paper",
  SUNKEN: "sc-sunken",
  SURFACE: "sc-surface",
  ATTENTION_SOFT: "sc-attention-soft",
  ATTENTION_INK: "sc-attention-ink",
  DANGER: "sc-danger",
};
const body = Object.entries(MAP).map(([py, token]) => `${py} = "${hex(token)}"`).join("\n");
const out = `"""Brand colours for emails and invoice PDFs. GENERATED from frontend/src/styles/theme.css (light theme).

Do not edit by hand: change theme.css, then run \`npm run brand:backend\` in frontend/.
"""

${body}
`;

const target = at("../../backend/app/services/brand_colors.py");
if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch {}
  if (current !== out) {
    console.error("FAIL backend/app/services/brand_colors.py is out of date. Run: npm run brand:backend");
    process.exit(1);
  }
  console.log("Backend brand colours match theme.css.");
} else {
  writeFileSync(target, out);
  console.log("Wrote backend/app/services/brand_colors.py");
}
