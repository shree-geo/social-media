import { cx } from "@/components/ui";
import logo from "@/config/logo.json";

type Shape = {
  d: string;
  role: "glyph" | "cut" | "accent";
  paint: "fill" | "stroke" | "both";
  width?: number;
  opacity?: number;
  ring?: number;
};

const COLOR = { glyph: "var(--sc-logo-glyph)", cut: "var(--sc-logo-tile)", accent: "var(--sc-logo-accent)" } as const;

/** The logo: a rounded tile with the active mark from src/config/logo.json. Colors follow the
 * theme (--sc-logo-*), so a palette change recolors it. The file icons (favicon, app icon) are
 * generated from the same config with `npm run brand:icons`. */
export function BrandMark({ className }: { className?: string }) {
  const size = logo.viewBox;
  const shift = (size - size * logo.glyphScale) / 2;
  const shapes = (logo.variants as Record<string, Shape[]>)[logo.active];
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cx("shrink-0 rounded-[22%]", className)} aria-hidden="true" focusable="false">
      <rect width={size} height={size} style={{ fill: COLOR.cut }} />
      <g transform={`translate(${shift} ${shift}) scale(${logo.glyphScale})`} strokeLinecap="round" strokeLinejoin="round">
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
