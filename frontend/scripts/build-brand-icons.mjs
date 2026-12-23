#!/usr/bin/env node
/**
 * Regenerates the file icons from src/config/logo.json and the brand colors in
 * src/styles/theme.css: public/brand/app-icon.svg, public/brand/app-icon-1024.png (Meta app icon),
 * src/app/icon.png and src/app/favicon.ico. Run: npm run brand:icons
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const logo = JSON.parse(readFileSync(at("../src/config/logo.json"), "utf8"));
const css = readFileSync(at("../src/styles/theme.css"), "utf8");
const light = css.slice(css.indexOf(":root {"), css.indexOf("/* 2. Dark theme"));
const token = (name) => light.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];

const tile = token("sc-brand-primary");
const glyph = token("sc-on-primary");
const accent = token("sc-brand-accent");
if (!tile || !glyph || !accent) throw new Error("Could not read the brand colors from theme.css");
const color = { glyph, cut: tile, accent };

const size = logo.viewBox;
const shift = (size - size * logo.glyphScale) / 2;
const paths = logo.variants[logo.active]
  .map((s) => {
    const fill = s.paint === "stroke" ? "none" : color[s.role];
    const stroke = s.paint !== "fill" ? color[s.role] : s.ring ? color.cut : "none";
    const width = s.paint !== "fill" ? s.width : s.ring ?? 0;
    const opacity = s.opacity ? ` opacity="${s.opacity}"` : "";
    return `<path d="${s.d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${opacity}/>`;
  })
  .join("");
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">` +
  `<rect width="${size}" height="${size}" fill="${tile}"/>` +
  `<g transform="translate(${shift} ${shift}) scale(${logo.glyphScale})" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>\n`;

writeFileSync(at("../public/brand/app-icon.svg"), svg);
const png = (px) => sharp(Buffer.from(svg), { density: (72 * px) / size }).resize(px, px).png().toBuffer();
writeFileSync(at("../public/brand/app-icon-1024.png"), await png(1024));
writeFileSync(at("../src/app/icon.png"), await png(512));

// favicon.ico: an ICO container holding one 48px PNG (supported by every current browser).
const ico = await png(48);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header[6] = 48;
header[7] = 48;
header.writeUInt16LE(1, 10); // color planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(ico.length, 14);
header.writeUInt32LE(22, 18);
writeFileSync(at("../src/app/favicon.ico"), Buffer.concat([header, ico]));
console.log(`Icons written for logo "${logo.active}" (tile ${tile}, accent ${accent}).`);
