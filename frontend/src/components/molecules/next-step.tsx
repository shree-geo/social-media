import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/**
 * "What to do now" for a detail page: a short title, one sentence, and the one button that does it.
 * Shown only while there is a next step (not for finished, cancelled or rejected records).
 */
export function NextStep({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  const t = useTranslations("States");
  return (
    <section aria-label={t("nextStep")} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-panel border border-primary/30 bg-primary-soft px-5 py-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("nextStep")}</p>
        <p className="mt-0.5 text-lg font-semibold text-ink">{title}</p>
        <p className="text-sm text-ink-muted">{children}</p>
      </div>
      <div className="max-sm:w-full max-sm:[&>*]:w-full">{action}</div>
    </section>
  );
}
