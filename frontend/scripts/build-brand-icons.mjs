#!/usr/bin/env node
/**
 * Regenerates every logo file from src/config/logo.json and the brand seeds in src/styles/theme.css:
 *   public/brand/app-icon.svg, public/brand/app-icon-1024.png (Meta app icon),
 *   src/app/icon.png, src/app/apple-icon.png, src/app/favicon.ico (16, 32 and 48 px),
 *   ../backend/app/services/mail/assets/logo.png (the logo attached to every email).
 * Run: npm run brand:icons
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const logo = JSON.parse(readFileSync(at("../src/config/logo.json"), "utf8"));
const css = readFileSync(at("../src/styles/theme.css"), "utf8");
const light = css.slice(css.indexOf(":root {"), css.indexOf("/* 2. Dark theme"));
const seed = (name) => light.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];

const brick = seed("sc-brand-primary");
const sky = seed("sc-brand-sky");
const marigold = seed("sc-brand-accent");
const onBrick = seed("sc-on-primary");
if (!brick || !sky || !marigold || !onBrick) throw new Error("Could not read the brand colors from theme.css");

const size = logo.viewBox;
const variant = (small) => (small && logo.variants[`${logo.active}Small`] ? `${logo.active}Small` : logo.active);
const isFlat = logo.flat.includes(logo.active);

/** The mark as an SVG string. `tile`: a colour to sit on, or null for a transparent background (flat logos only). */
function markSvg({ small = false, tile, glyph }) {
  const name = variant(small);
  const color = { glyph, cut: tile ?? glyph, accent: sky, highlight: marigold };
  const scale = tile ? logo.glyphScale : 1;
  const shift = (size - size * scale) / 2;
  const paths = logo.variants[name]
    .map((s) => {
      const fill = s.paint === "stroke" ? "none" : color[s.role];
      const stroke = s.paint !== "fill" ? color[s.role] : s.ring ? color.cut : "none";
      const width = s.paint !== "fill" ? s.width : s.ring ?? 0;
      const opacity = s.opacity ? ` opacity="${s.opacity}"` : "";
      return `<path d="${s.d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${opacity}/>`;
    })
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">` +
    (tile ? `<rect width="${size}" height="${size}" fill="${tile}"/>` : "") +
    `<g transform="translate(${shift} ${shift}) scale(${scale})" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>\n`
  );
}

const png = (svg, px) => sharp(Buffer.from(svg), { density: (72 * px) / size }).resize(px, px).png().toBuffer();

// App icons sit on a brick tile with the glyph in white (older logos: tile in brick, glyph in --sc-on-primary).
const tileSvg = markSvg({ tile: brick, glyph: onBrick });
const tileSmallSvg = markSvg({ small: true, tile: brick, glyph: onBrick });
writeFileSync(at("../public/brand/app-icon.svg"), tileSvg);
writeFileSync(at("../public/brand/app-icon-1024.png"), await png(tileSvg, 1024));
writeFileSync(at("../src/app/icon.png"), await png(tileSvg, 512));

// apple-icon.png: the home-screen icon on iPhone and iPad (180 px, full-bleed tile; iOS rounds the corners).
writeFileSync(at("../src/app/apple-icon.png"), await png(tileSvg, 180));

// favicon.ico: an ICO container holding 16, 32 and 48 px PNGs (supported by every current browser), drawn with the small mark.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((px) => png(tileSmallSvg, px)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((px, i) => {
  const entry = 6 + 16 * i;
  header[entry] = px;
  header[entry + 1] = px;
  header.writeUInt16LE(1, entry + 4); // color planes
  header.writeUInt16LE(32, entry + 6); // bits per pixel
  header.writeUInt32LE(images[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += images[i].length;
});
writeFileSync(at("../src/app/favicon.ico"), Buffer.concat([header, ...images]));

// Email logo: the flat mark on a transparent background (mail apps cannot draw SVG); older logos keep their tile.
const mailSvg = isFlat ? markSvg({ glyph: brick }) : tileSvg;
writeFileSync(at("../../backend/app/services/mail/assets/logo.png"), await png(mailSvg, 224));

console.log(`Logo files written for "${logo.active}" (brick ${brick}, sky ${sky}, marigold ${marigold}).`);
