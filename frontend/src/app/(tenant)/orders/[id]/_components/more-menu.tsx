"use client";

import { ChevronDown } from "lucide-react";
import { useRef } from "react";

import { buttonClass } from "@/components/atoms/button";
import { cx } from "@/lib/cx";


/** Less common steps (skip ahead, cancel) live here so the main button stays obvious. */
export function MoreMenu({ actions }: { actions: { key: string; label: string; danger: boolean; run: () => void }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} className="relative">
      <summary className={cx(buttonClass("secondary"), "cursor-pointer list-none")}>
        More
        <ChevronDown className="size-4" aria-hidden />
      </summary>
      <ul className="absolute right-0 z-menu mt-1 w-60 overflow-hidden rounded-panel border border-line bg-surface py-1 shadow-lg">
        {actions.map((a) => (
          <li key={a.key}>
            <button
              type="button"
              onClick={() => {
                ref.current?.removeAttribute("open");
                a.run();
              }}
              className={cx("w-full px-4 py-2 text-left text-sm hover:bg-sunken", a.danger ? "text-danger" : "text-ink")}
            >
              {a.label}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
