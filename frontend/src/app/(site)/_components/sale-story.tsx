"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, type CSSProperties, type ReactNode, useRef } from "react";

import { RING_PARTS, type RingPart, RingShape } from "@/components/atoms/ring";
import { cx } from "@/lib/cx";

import { partOf, STEP_MS } from "./sale-clock";
import { useSaleStory } from "./use-sale-story";

export type SalePart = { name: string; big: string; small: string; panel: ReactNode };

const EASE = "duration-900 ease-[cubic-bezier(.3,.75,.25,1)] motion-reduce:transition-none";
/** Where the outer edge of the current part is, in ring units: the line to the panel starts there. */
const REACH = [36.75, 40.95, 45.68, 50.93];

/**
 * Sizes of the turning ring. --u: one unit of the drawing; --r: from the middle to the names;
 * --o: extra turn, so that the current part points right to the panel, or down to it on small screens.
 */
const SIZES =
  "[--o:90deg] [--r:117px] [--u:1.6px] min-[351px]:[--r:132px] min-[351px]:[--u:1.9px] min-[376px]:[--r:143px] min-[376px]:[--u:2.05px] site-wide:[--o:0deg] site-wide:[--r:196px] site-wide:[--u:3.1px]";

function StepButton(props: ComponentProps<"button">) {
  return <button type="button" className="grid size-11 cursor-pointer place-items-center rounded-site-control text-ink hover:bg-site-quiet" {...props} />;
}

/** "One sale, start to finish": everything on screen follows from one number, the turn. */
export function SaleStory({ id, title, intro, parts }: { id: string; title: string; intro: string; parts: Record<RingPart, SalePart> }) {
  const t = useTranslations("Site");
  const section = useRef<HTMLElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const { turn, playing, seen, move, toggle } = useSaleStory(section);
  const now = partOf(turn);

  /** The pressed name disappears, so the keyboard goes on from the panel that opened. */
  function pick(by: number) {
    move(by);
    panels.current?.focus({ preventScroll: true });
  }

  return (
    <section id={id} ref={section} aria-label={title} className={cx("border-t border-line py-site-section", SIZES)}>
      <h2 className="text-site-section font-semibold">{title}</h2>
      <p className="mt-2 max-w-150 text-site-intro leading-normal text-balance text-ink-muted site-wide:mt-3">{intro}</p>

      <div className="mt-3.5 grid items-center site-wide:mt-6 site-wide:grid-cols-[30rem_minmax(0,1fr)]">
        <div className="relative -mx-site-gutter h-80.5 overflow-x-clip site-wide:mx-0 site-wide:h-108">
          <svg
            viewBox="-50 -50 100 100"
            aria-hidden="true"
            focusable="false"
            className={cx("absolute top-1/2 left-1/2 -mt-[calc(var(--u)*50)] -ml-[calc(var(--u)*50)] size-[calc(var(--u)*100)] overflow-visible transition-transform", EASE)}
            style={{ transform: `rotate(calc(${-135 - 90 * turn}deg + var(--o)))` }}
          >
            {RING_PARTS.map((part, i) => (
              <RingShape
                key={part}
                part={part}
                reached={i <= now}
                className="transition-[fill,transform] duration-600 ease-[cubic-bezier(.3,.75,.25,1)] motion-reduce:transition-none"
                style={{ transform: `scale(${i === now ? 1.05 : 1})` }}
              />
            ))}
          </svg>

          <div className="absolute top-1/2 left-1/2 grid w-23 -translate-x-1/2 -translate-y-1/2 items-center text-center site-wide:w-38.5">
            {RING_PARTS.map((part, i) => (
              <p key={part} className={cx("[grid-area:1/1] transition-[opacity,visibility] duration-400 motion-reduce:transition-none", i !== now && "invisible opacity-0")}>
                <span className="block text-site-small leading-tight font-semibold tracking-tight min-[351px]:text-site-body site-wide:text-site-part">{parts[part].big}</span>
                <span className="mt-1 block text-site-small leading-snug text-ink-muted">{parts[part].small}</span>
              </p>
            ))}
          </div>

          {RING_PARTS.map((part, i) => {
            const at = `(${90 + 90 * (i - turn)}deg + var(--o))`;
            const ahead = partOf(i - turn);
            return (
              <button
                key={part}
                type="button"
                onClick={() => pick(ahead === 3 ? -1 : ahead)}
                className={cx(
                  "absolute top-1/2 left-1/2 min-h-11 cursor-pointer rounded-site-control px-2 text-site-name font-medium whitespace-nowrap transition-[transform,opacity,visibility] hover:bg-site-quiet",
                  EASE,
                  i === now && "invisible opacity-0",
                  i > now ? "text-ink-muted" : "text-ink",
                )}
                style={{ transform: `translate(-50%,-50%) rotate(calc(${at})) translateY(calc(-1 * var(--r))) rotate(calc(-1 * ${at}))` }}
              >
                {parts[part].name}
              </button>
            );
          })}

          {/* The line from the current part to the panel: down on small screens, to the right on wide ones. */}
          <span
            aria-hidden
            className={cx(
              "absolute top-[calc(50%+var(--g)*var(--u)+8px)] bottom-0 left-[calc(50%-1px)] w-0.5 bg-ink transition-[top,left] site-wide:top-[calc(50%-1px)] site-wide:right-0 site-wide:bottom-auto site-wide:left-[calc(50%+var(--g)*var(--u)+10px)] site-wide:h-0.5 site-wide:w-auto",
              EASE,
            )}
            style={{ "--g": REACH[now] } as CSSProperties}
          />
        </div>

        <div ref={panels} tabIndex={-1} className="grid min-w-0 border-t-2 border-ink pt-5.5 site-wide:border-t-0 site-wide:border-l-2 site-wide:pt-0 site-wide:pl-11">
          {RING_PARTS.map((part, i) => (
            <div
              key={part}
              className={cx(
                "min-w-0 [grid-area:1/1] transition-[opacity,transform,visibility] duration-400 motion-reduce:transition-none",
                i !== now && "invisible translate-y-4 opacity-0 site-wide:translate-x-6 site-wide:translate-y-0",
              )}
            >
              {parts[part].panel}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 -mr-2.5 flex items-center gap-1.5 site-wide:mt-5 site-wide:pl-131.5">
        <div className="mr-3.5 h-0.5 flex-1 overflow-hidden bg-line" aria-hidden>
          {playing && seen && <div key={turn} className="h-full origin-left animate-fill-line bg-accent-ink motion-reduce:hidden" style={{ animationDuration: `${STEP_MS}ms` }} />}
        </div>
        <StepButton aria-label={t("sale_back")} onClick={() => move(-1)}>
          <ChevronLeft className="size-5" aria-hidden />
        </StepButton>
        <StepButton aria-label={playing ? t("sale_pause") : t("sale_play")} onClick={toggle}>
          {playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5 fill-current" aria-hidden />}
        </StepButton>
        <StepButton aria-label={t("sale_next")} onClick={() => move(1)}>
          <ChevronRight className="size-5" aria-hidden />
        </StepButton>
      </div>
    </section>
  );
}
