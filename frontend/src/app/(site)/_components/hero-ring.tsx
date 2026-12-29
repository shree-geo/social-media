"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { RING_PARTS, type RingPart, RingShape } from "@/components/atoms/ring";
import { cx } from "@/lib/cx";

const PLACE: Record<RingPart, string> = {
  chat: "bottom-11 left-0",
  order: "top-11 left-0",
  delivery: "top-11 right-0",
  payment: "right-0 bottom-4",
};

/** The big ring at the top of the home page. Press a name: that part stays strong and the middle says what happened there today. */
export function HeroRing() {
  const t = useTranslations("Site");
  const [active, setActive] = useState<RingPart | null>(null);
  const names = { chat: t("partChat"), order: t("partOrder"), delivery: t("partDelivery"), payment: t("partPayment") };
  const says = {
    chat: ["6", t("home_ring_chat")],
    order: ["4", t("home_ring_order")],
    delivery: ["3", t("home_ring_delivery")],
    payment: [t("home_ring_paid"), t("home_ring_payment")],
  };
  const [big, small] = active ? says[active] : [t("home_you"), t("home_press")];
  return (
    <div className="relative h-110 min-w-0 site-menu:h-160">
      <svg viewBox="-50 -50 100 100" className="absolute inset-0 m-auto w-full max-w-82.5 site-menu:max-w-130" aria-hidden="true" focusable="false">
        {RING_PARTS.map((part) => (
          <RingShape key={part} part={part} className={cx("transition-opacity duration-200 motion-reduce:transition-none", active && active !== part && "opacity-25")} />
        ))}
      </svg>
      <div role="status" className="absolute top-1/2 left-1/2 w-40 -translate-x-1/2 -translate-y-1/2 text-center site-menu:w-62">
        {!active && (
          <svg viewBox="-15 -18 30 38" className="mx-auto mb-1.5 h-10 w-8 min-[360px]:h-15 min-[360px]:w-12 site-menu:mb-2 site-menu:h-27 site-menu:w-21" aria-hidden="true" focusable="false">
            <RingShape part="head" />
            <RingShape part="body" />
          </svg>
        )}
        <span className="block text-[1.875rem] leading-[1.1] font-bold tracking-tight site-menu:text-[2.75rem]">{big}</span>
        <span className="mx-auto mt-1 block max-w-31 text-site-small leading-snug text-balance site-menu:max-w-45 site-menu:text-site-body">{small}</span>
      </div>
      {RING_PARTS.map((part) => (
        <button
          key={part}
          type="button"
          aria-pressed={active === part}
          onClick={() => setActive(active === part ? null : part)}
          className={cx(
            "absolute min-h-12 cursor-pointer rounded-site-control px-4 text-site-intro font-semibold",
            PLACE[part],
            active === part ? "bg-ink text-site" : "text-ink hover:bg-site-quiet",
          )}
        >
          {names[part]}
        </button>
      ))}
    </div>
  );
}
