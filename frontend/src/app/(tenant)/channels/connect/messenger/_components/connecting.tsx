"use client";

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { type PageResult } from "@/lib/channels";
import type { PageChannel } from "@/lib/page-channel";

export function Connecting({ channel, results }: { channel: PageChannel; results: PageResult[] | null }) {
  const t = useTranslations("Connect");
  const checks = [1, 2, 3].map((n) => t(`${channel}.check${n}`));
  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{results ? t("results") : t("connecting")}</h1>
      {!results ? (
        <ul className="mt-6 space-y-3">
          {checks.map((c) => (
            <li key={c} className="flex items-center gap-3 text-ink">
              <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
              {c}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-6 space-y-3">
          {results.map((r) => (
            <li key={r.page_id} className="flex items-start gap-3">
              {r.ok ? (
                <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden />
              ) : (
                <AlertTriangle className="mt-0.5 size-5 text-danger" aria-hidden />
              )}
              <span>
                <span className="block font-medium text-ink">{r.name}</span>
                <span className="text-sm text-ink-muted">{r.ok ? t("connected") : r.message}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
