import { cx } from "@/lib/cx";
import { type LogoRole, resolveLogo } from "@/lib/logo";

const COLOR: Record<LogoRole, string> = {
  glyph: "var(--sc-logo-glyph)",
  cut: "var(--sc-logo-tile)",
  accent: "var(--sc-logo-accent)",
  highlight: "var(--sc-logo-highlight)",
};

/** The logo, drawn from src/config/logo.json (what to draw is decided in lib/logo.ts). Colors follow
 * the theme (--sc-logo-*), so a palette change recolors it. Flat variants (kendra) have no tile and
 * fill the box; older variants sit on a rounded tile. `small` picks the simpler small-size mark.
 * The file icons (favicon, app icon) are generated from the same config with `npm run brand:icons`. */
export function BrandMark({ className, small = false }: { className?: string; small?: boolean }) {
  const { size, shift, scale, flat, shapes } = resolveLogo(small);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cx("shrink-0", !flat && "rounded-[22%]", className)} aria-hidden="true" focusable="false">
      {!flat && <rect width={size} height={size} style={{ fill: COLOR.cut }} />}
      <g transform={`translate(${shift} ${shift}) scale(${scale})`} strokeLinecap="round" strokeLinejoin="round">
        {shapes.map((s, i) => (
          <path
            key={i}
            d={s.d}
            opacity={s.opacity}
            style={{
              fill: s.paint === "stroke" ? "none" : COLOR[s.role],
              stroke: s.paint !== "fill" ? COLOR[s.role] : s.ring ? COLOR.cut : "none",
              strokeWidth: s.paint !== "fill" ? s.width : s.ring,
            }}
          />
        ))}
      </g>
    </svg>
  );
}
