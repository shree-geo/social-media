"use client";

import { useTranslations } from "next-intl";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** A console page crashed. The sidebar (console layout) stays; only the content area is replaced. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("States");
  return (
    <ErrorPanel
      title={t("pageError")}
      onRetry={reset}
      retryLabel={t("tryAgain")}
      referenceLabel={t("referenceLabel")}
      links={[{ href: "/admin/overview", label: t("goOverview") }]}
      reference={error.digest}
    >
      {t("consoleErrorBody")}
    </ErrorPanel>
  );
}
