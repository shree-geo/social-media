import logo from "@/config/logo.json";
import { cx } from "@/lib/cx";

const COLOR = {
  glyph: "var(--sc-logo-glyph)",
  accent: "var(--sc-logo-accent)",
  highlight: "var(--sc-logo-highlight)",
} as const;

/** The logo, drawn inline from the shapes in src/config/logo.json. Colors follow the theme (--sc-logo-*),
 * so it is brick in light mode and white in dark mode, and costs no extra request. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${logo.viewBox} ${logo.viewBox}`} className={cx("shrink-0", className)} aria-hidden="true" focusable="false">
      {logo.shapes.map((s) => (
        <path key={s.part} d={s.d} style={{ fill: COLOR[s.role as keyof typeof COLOR] }} />
      ))}
    </svg>
  );
}
