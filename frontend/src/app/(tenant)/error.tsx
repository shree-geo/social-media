"use client";

import { useTranslations } from "next-intl";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** A page crashed. The sidebar (tenant layout) stays; only the page area is replaced. */
export default function TenantError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("States");
  return (
    <main className="min-w-0 flex-1">
      <ErrorPanel
        title={t("pageError")}
        onRetry={reset}
        retryLabel={t("tryAgain")}
        referenceLabel={t("referenceLabel")}
        links={[{ href: "/dashboard", label: t("goHome") }]}
        reference={error.digest}
      >
        {t("pageErrorBody")}
      </ErrorPanel>
    </main>
  );
}
