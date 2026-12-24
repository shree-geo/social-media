"use client";

import { Check } from "lucide-react";

import { cx } from "@/lib/cx";
import { type Copy, type Step, stepsFor } from "@/lib/page-channel";

export function Stepper({ current, copy }: { current: Step; copy: Copy }) {
  const STEPS = stepsFor(copy);
  const index = STEPS.findIndex((s) => s.key === current);
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label="Progress">
      {STEPS.map((step, i) => (
        <li key={step.key} className="flex flex-1 items-center gap-2">
          <span
            className={cx(
              "tabular grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
              i < index ? "bg-success text-white" : i === index ? "bg-primary text-on-primary" : "border border-line-strong text-ink-subtle",
            )}
            aria-current={i === index ? "step" : undefined}
          >
            {i < index ? <Check className="size-4" aria-hidden /> : i + 1}
          </span>
          <span className={cx("hidden text-sm sm:inline", i === index ? "font-medium text-ink" : "text-ink-muted")}>{step.label}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}
