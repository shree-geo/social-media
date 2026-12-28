"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { cx } from "@/lib/cx";
import { type PageChannel, type Step } from "@/lib/page-channel";

export function Stepper({ current, channel }: { current: Step; channel: PageChannel }) {
  const t = useTranslations("Connect");
  const STEPS: { key: Step; label: string }[] = [
    { key: "intro", label: t("stepLogin") },
    { key: "choose", label: t(`${channel}.stepChoose`) },
    { key: "connecting", label: t("stepConnect") },
    { key: "test", label: t("stepTest") },
  ];
  const index = STEPS.findIndex((s) => s.key === current);
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label={t("progress")}>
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
