import type { CSSProperties } from "react";

import logo from "@/config/logo.json";

/** The middle of the ring in the logo's own numbers. The box is cut to 100 x 100 around it. */
const X = 43.25;
const Y = 45.5;

const COLOR = {
  chat: "var(--sc-logo-highlight)",
  order: "var(--sc-logo-accent)",
  delivery: "var(--sc-ring-main)",
  payment: "var(--sc-ring-main)",
  head: "var(--sc-ring-main)",
  body: "var(--sc-ring-main)",
} as const;
type Part = keyof typeof COLOR;

/** The four parts of a sale, in order. */
export const RING_PARTS = ["chat", "order", "delivery", "payment"] as const;
export type RingPart = (typeof RING_PARTS)[number];

/** One part by itself, for the rings that move. The middle of the ring is at 0,0, so use `viewBox="-50 -50 100 100"`. */
export function RingShape({ part, reached = true, className, style }: { part: Part; reached?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <g className={className} style={{ fill: reached ? COLOR[part] : "var(--sc-ring-idle)", ...style }}>
      <path d={logo.shapes.find((s) => s.part === part)?.d} transform={`translate(${-X} ${-Y})`} />
    </g>
  );
}

/** Signs that take the person's place in the middle, drawn around 0,0. */
const SIGN = {
  missing: <path d="M7 -2A9 9 0 1 1 -11 -2A9 9 0 1 1 7 -2M5 5l7 7" strokeWidth="4" />,
  loose: <path d="M0 -12V3M0 11.5v.1" strokeWidth="5" />,
  idle: <path d="M-5.5 -9V9M5.5 -9V9" strokeWidth="5" />,
} as const;

/**
 * The big ring: chat, order, delivery and payment around the person. Shapes come from config/logo.json.
 * `full` the whole ring, `missing` one part is gone (page not found), `loose` one part slipped (error),
 * `idle` all grey (account paused). Decoration only: the heading beside it says the same.
 */
export function Ring({ look = "full", className }: { look?: "full" | keyof typeof SIGN; className?: string }) {
  const shapes = logo.shapes.filter((s) => look === "full" || (s.part !== "head" && s.part !== "body"));
  return (
    <svg viewBox={`${X - 50} ${Y - 50} 100 100`} className={className} overflow="visible" aria-hidden="true" focusable="false">
      {shapes.map((s) => {
        const gone = look === "missing" && s.part === "delivery";
        const slipped = look === "loose" && s.part === "delivery";
        return (
          <path
            key={s.part}
            d={s.d}
            transform={slipped ? `translate(4 -3) rotate(9 ${X} ${Y})` : undefined}
            style={
              gone
                ? { fill: "none", stroke: "var(--sc-line-strong)", strokeWidth: 1.2, strokeDasharray: "3 3" }
                : { fill: look === "idle" ? "var(--sc-ring-idle)" : COLOR[s.part as Part] }
            }
          />
        );
      })}
      {look !== "full" && (
        <g transform={`translate(${X} ${Y})`} fill="none" stroke="var(--sc-ink)" strokeLinecap="round" strokeLinejoin="round">
          {SIGN[look]}
        </g>
      )}
    </svg>
  );
}
