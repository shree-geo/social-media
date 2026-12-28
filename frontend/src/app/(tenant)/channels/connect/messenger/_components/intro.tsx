"use client";

import { MessageCircle, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import type { PageChannel } from "@/lib/page-channel";

export function Intro({
  channel,
  ready,
  unavailable,
  busy,
  error,
  onContinue,
}: {
  channel: PageChannel;
  ready: boolean;
  unavailable: boolean;
  busy: boolean;
  error: string | null;
  onContinue: () => void;
}) {
  const t = useTranslations("Connect");
  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{t(`${channel}.introTitle`)}</h1>
      <p className="mt-2 text-ink-muted">{t(`${channel}.introBody`)}</p>
      <ol className="mt-6 space-y-3">
        {[1, 2, 3].map((n, i) => (
          <li key={n} className="flex gap-3">
            <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{i + 1}</span>
            <span className="text-ink">{t(`${channel}.step${n}`)}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 rounded-panel bg-sunken p-4 text-sm text-ink-muted">
        <p className="font-medium text-ink">{t("beforeStart")}</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {[1, 2, 3].map((n) => (
            <li key={n}>{t(`${channel}.before${n}`)}</li>
          ))}
        </ul>
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
        <ShieldCheck className="size-4 text-success" aria-hidden />
        {t("passwordNote")}
      </p>
      {error && (
        <div className="mt-6">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <Button className="mt-6 w-full sm:w-auto" onClick={onContinue} disabled={!ready} loading={busy} icon={MessageCircle}>
        {ready ? t("continueFb") : unavailable ? t("notAvailable") : t("gettingReady")}
      </Button>
    </section>
  );
}
