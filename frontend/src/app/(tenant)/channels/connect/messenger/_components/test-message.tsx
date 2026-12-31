"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { buttonClass } from "@/components/atoms/button";
import { api } from "@/lib/api";
import { type PageResult } from "@/lib/channels";
import { type ConversationPage } from "@/lib/inbox";
import { type PageChannel } from "@/lib/page-channel";

export function TestMessage({ channel, pages, since }: { channel: PageChannel; pages: PageResult[]; since: number }) {
  const t = useTranslations("Connect");
  const arrived = useQuery({
    queryKey: [`${channel}-test`, since],
    queryFn: () => api<ConversationPage>("tenant", "GET", `/api/v1/conversations?provider=${channel}&group=chat&limit=5`),
    refetchInterval: (query) =>
      query.state.data?.items.some((c) => c.last_message_at && new Date(c.last_message_at).getTime() >= since) ? false : 3000,
  });
  const first = arrived.data?.items.find((c) => c.last_message_at && new Date(c.last_message_at).getTime() >= since);
  const names = pages.map((p) => p.name).join(t("connectedAnd"));
  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{t("isConnected", { count: pages.length, names })}</h1>
      <p className="mt-2 text-ink-muted">{t("testIntro")} {t(`${channel}.testHint`, { names })}</p>
      <div className="mt-6 rounded-panel border border-line bg-surface p-5">
        {first ? (
          <p className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden />
            <span>
              <span className="block font-medium text-ink">{t("received", { name: first.customer.display_name })}</span>
              <span className="text-sm text-ink-muted">{first.last_message_preview}</span>
            </span>
          </p>
        ) : (
          <p className="flex items-center gap-3 text-ink-muted">
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
            {t("waitingTest")}
          </p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={first ? `/inbox/${first.id}` : "/inbox"} className={buttonClass("primary")}>
          {t("openInbox")}
        </Link>
        <Link href="/channels" className={buttonClass("ghost")}>
          {first ? t("done") : t("skipTest")}
        </Link>
      </div>
    </section>
  );
}
