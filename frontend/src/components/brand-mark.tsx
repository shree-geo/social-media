import logo from "@/config/logo.json";
import { cx } from "@/lib/cx";

type Shape = {
  d: string;
  role: "glyph" | "cut" | "accent" | "highlight";
  paint: "fill" | "stroke" | "both";
  width?: number;
  opacity?: number;
  ring?: number;
};

const COLOR = {
  glyph: "var(--sc-logo-glyph)",
  cut: "var(--sc-logo-tile)",
  accent: "var(--sc-logo-accent)",
  highlight: "var(--sc-logo-highlight)",
} as const;

/** The logo, drawn from the active variant in src/config/logo.json. Colors follow the theme
 * (--sc-logo-*), so a palette change recolors it. Flat variants (kendra) have no tile and fill the
 * whole box; older variants sit on a rounded tile. `small` picks the simpler small-size mark.
 * The file icons (favicon, app icon) are generated from the same config with `npm run brand:icons`. */
export function BrandMark({ className, small = false }: { className?: string; small?: boolean }) {
  const size = logo.viewBox;
  const variants = logo.variants as Record<string, Shape[]>;
  const flatVariants = logo.flat as string[];
  const useSmall = small && flatVariants.includes(logo.active) && variants[`${logo.active}Small`];
  const active = useSmall ? `${logo.active}Small` : logo.active;
  const flat = flatVariants.includes(active);
  const scale = flat ? 1 : logo.glyphScale;
  const shift = (size - size * scale) / 2;
  const shapes = variants[active];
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
