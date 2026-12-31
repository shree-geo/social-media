#!/usr/bin/env node
/**
 * Checks src/styles/theme.css against WCAG 2.2 AA, for the light and the dark theme.
 * Run: npm run check:contrast. Exits 1 if any pair fails or a brand seed drifts from its token.
 *
 * Text pairs need 4.5:1. Control borders and the focus ring need 3:1.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const css = readFileSync(fileURLToPath(new URL("../src/styles/theme.css", import.meta.url)), "utf8");

/** `--sc-name: value;` declarations of one block. */
function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--(sc-[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const lightBlock = css.slice(css.indexOf(":root {"), css.indexOf("/* 2. Dark theme"));
const darkStart = css.indexOf(':root[data-theme="dark"]');
if (darkStart < 0) throw new Error("Dark theme block not found in theme.css");
const darkBlock = css.slice(darkStart, css.indexOf("/* 3. Typography"));
const light = vars(lightBlock);
const dark = { ...light, ...vars(darkBlock) };

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => {
  const [r, g, b] = hexToRgb(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Resolve `var(--sc-x)` references and reject anything that is not a plain hex. */
function resolve(theme, name) {
  let v = theme[name];
  for (let i = 0; i < 5 && v && v.startsWith("var("); i++) v = theme[v.slice(6, -1)];
  if (!v || !/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`--${name} is not a plain hex color (got "${v}")`);
  return v;
}

const TEXT = 4.5;
const UI = 3;
const SURFACES = ["sc-paper", "sc-surface", "sc-sunken"];
const pairs = [];
const on = (fg, bgs, min) => bgs.forEach((bg) => pairs.push([fg, bg, min]));

on("sc-ink", SURFACES, TEXT);
on("sc-ink-muted", SURFACES, TEXT);
on("sc-ink-subtle", SURFACES, TEXT);
on("sc-primary", [...SURFACES, "sc-primary-soft"], TEXT); // links and brand text
on("sc-on-primary", ["sc-primary", "sc-primary-hover"], TEXT);
on("sc-on-attention", ["sc-attention"], TEXT);
on("sc-attention-ink", ["sc-attention-soft"], TEXT);
on("sc-on-danger", ["sc-danger"], TEXT);
for (const tone of ["success", "danger"]) on(`sc-${tone}`, [`sc-${tone}-soft`, "sc-surface"], TEXT);
for (const stage of ["new", "confirmed", "ready", "out", "done", "bad"]) on(`sc-stage-${stage}`, [`sc-stage-${stage}-soft`], TEXT);
on("sc-nav-ink", ["sc-nav-bg"], TEXT);
on("sc-nav-ink-muted", ["sc-nav-bg"], TEXT);
on("sc-line-strong", ["sc-surface", "sc-paper"], UI); // input and control borders
on("sc-focus", ["sc-paper", "sc-surface", "sc-sunken"], UI);
on("sc-primary", ["sc-paper"], UI);
on("sc-ink", ["sc-primary-soft", "sc-attention-soft"], TEXT);
on("sc-attention-ink", ["sc-surface", "sc-paper"], TEXT);
on("sc-nav-marker", ["sc-nav-bg"], UI); // the bar beside the current page
on("sc-line-strong", ["sc-sunken"], UI);

// Website, log in and message pages.
const SITE = ["sc-site-bg", "sc-site-quiet"];
for (const text of ["sc-ink", "sc-ink-muted", "sc-accent-ink", "sc-danger"]) on(text, SITE, TEXT);
on("sc-line-strong", SITE, UI);
on("sc-focus", SITE, TEXT); // also the colour of links and "Show" in forms
on("sc-band", ["sc-on-band-soft"], TEXT); // white button on the band, pressed
on("sc-on-ring-main", ["sc-ring-main"], TEXT);
on("sc-on-band", ["sc-band", "sc-band-hover"], TEXT);
on("sc-on-band-soft", ["sc-band"], TEXT);
on("sc-band-line", ["sc-band"], UI);

let failures = 0;
for (const [label, theme] of [["light", light], ["dark", dark]]) {
  for (const [fg, bg, min] of pairs) {
    const r = ratio(resolve(theme, fg), resolve(theme, bg));
    if (r < min) {
      failures++;
      console.error(`FAIL ${label}: --${fg} on --${bg} is ${r.toFixed(2)}:1, needs ${min}:1`);
    }
  }
}

// Tokens that stand for a brand seed are written as var(--sc-brand-*); they must resolve to it,
// and the seed must be a plain hex (light theme; the dark theme is checked through the pairs above).
for (const [seed, token] of [["sc-brand-primary", "sc-primary"], ["sc-brand-accent", "sc-attention"], ["sc-brand-base", "sc-paper"]]) {
  if (resolve(light, seed).toLowerCase() !== resolve(light, token).toLowerCase()) {
    failures++;
    console.error(`FAIL seed: --${seed} (${light[seed]}) differs from --${token} (${light[token]}). Update both.`);
  }
}
for (const name of ["sc-logo-glyph", "sc-logo-accent", "sc-logo-highlight"]) resolve(light, name);

if (failures) {
  console.error(`\n${failures} problem(s).`);
  process.exit(1);
}
console.log(`Contrast OK: ${pairs.length} pairs x light and dark pass WCAG 2.2 AA; brand seeds match their tokens.`);
