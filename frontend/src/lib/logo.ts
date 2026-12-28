import logo from "@/config/logo.json";

export type LogoRole = "glyph" | "cut" | "accent" | "highlight";
export type LogoShape = {
  d: string;
  role: LogoRole;
  paint: "fill" | "stroke" | "both";
  width?: number;
  opacity?: number;
  ring?: number;
};

/** Picks what to draw from src/config/logo.json: the active variant (or its small version),
 * whether it sits on a tile, and how far to scale it. Pure, so BrandMark only has to draw. */
export function resolveLogo(small = false) {
  const variants = logo.variants as Record<string, LogoShape[]>;
  const flatVariants = logo.flat as string[];
  const smallName = `${logo.active}Small`;
  const name = small && flatVariants.includes(logo.active) && variants[smallName] ? smallName : logo.active;
  const flat = flatVariants.includes(name);
  const scale = flat ? 1 : logo.glyphScale;
  return { size: logo.viewBox, shift: (logo.viewBox - logo.viewBox * scale) / 2, scale, flat, shapes: variants[name] };
}
