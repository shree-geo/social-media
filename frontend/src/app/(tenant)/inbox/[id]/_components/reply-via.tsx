"use client";

import { Clock, Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import { useLabels } from "@/hooks/use-labels";
import { CHANNEL_DOT } from "@/lib/channel-meta";
import { cx } from "@/lib/cx";
import { type ChannelThread } from "@/lib/inbox";
import { threadLabel } from "@/lib/inbox-thread";

/** "Reply on": pick which of the customer's channels the reply goes out on. */
export function ReplyVia({ threads, target, onPick }: { threads: ChannelThread[]; target: ChannelThread; onPick: (id: string) => void }) {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const hint = { open: undefined, human_agent: t("hintHumanAgent"), template: t("hintTemplate"), closed: t("hintClosed") } as const;
  return (
    <div className="mb-2 flex items-center gap-1.5 overflow-x-auto" role="radiogroup" aria-label={t("replyOn")}>
      <span className="shrink-0 text-xs font-medium text-ink-muted">{t("replyOn")}</span>
      {threads.map((th) => {
        const usable = th.channel_connected && th.reply_mode !== "closed";
        const on = th.id === target.id;
        return (
          <button
            key={th.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(th.id)}
            title={!th.channel_connected ? t("channelDisconnected") : hint[th.reply_mode]}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
              on ? "border-primary bg-primary-soft text-primary" : "border-line text-ink-muted hover:border-line-strong",
              !usable && "opacity-60",
            )}
          >
            <span className={cx("size-2 rounded-full", CHANNEL_DOT[th.provider] ?? "bg-ink-subtle")} aria-hidden />
            {threadLabel(th, threads, labels.channel)}
            {!usable && <Lock className="size-3" aria-hidden />}
            {usable && th.reply_mode !== "open" && <Clock className="size-3" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
