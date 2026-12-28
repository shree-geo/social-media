import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * One frame for every page: the width, the side padding and the top padding live here and nowhere else.
 *
 *   narrow   wizards, follow-ups, settings        (42rem)
 *   form     a single form or a short list        (48rem)
 *   default  detail pages and staff               (64rem)
 *   wide     lists, reports and big detail pages  (72rem)
 *   full     the lead board                       (96rem)
 *
 * The business app uses `as="main"` (it pads itself); the admin console's shell already pads, so it uses `as="div"`.
 * Every page in both apps uses `full`, so the side margins are the same on all of them (`px-4 sm:px-6`).
 */
const WIDTH = {
  narrow: "max-w-2xl",
  form: "max-w-3xl",
  default: "max-w-5xl",
  wide: "max-w-6xl",
  full: "max-w-[96rem]",
} as const;

export type PageWidth = keyof typeof WIDTH;

export function PageFrame({ width = "wide", as: Tag = "main", className, children }: {
  width?: PageWidth;
  as?: "main" | "div";
  className?: string;
  children: ReactNode;
}) {
  return <Tag className={cx("mx-auto w-full", WIDTH[width], Tag === "main" && "px-4 py-4 sm:px-6 sm:py-6", className)}>{children}</Tag>;
}
