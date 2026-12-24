"use client";

import { Clock, Lock } from "lucide-react";

import { CHANNEL_DOT } from "@/lib/channel-meta";
import { cx } from "@/lib/cx";
import { type ChannelThread } from "@/lib/inbox";
import { MODE_HINT, threadLabel } from "@/lib/inbox-thread";

/** "Reply on": pick which of the customer's channels the reply goes out on. */
export function ReplyVia({ threads, target, onPick }: { threads: ChannelThread[]; target: ChannelThread; onPick: (id: string) => void }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 overflow-x-auto" role="radiogroup" aria-label="Reply on">
      <span className="shrink-0 text-xs font-medium text-ink-muted">Reply on</span>
      {threads.map((t) => {
        const usable = t.channel_connected && t.reply_mode !== "closed";
        const on = t.id === target.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(t.id)}
            title={!t.channel_connected ? "This channel is disconnected" : MODE_HINT[t.reply_mode]}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors",
              on ? "border-primary bg-primary-soft text-primary" : "border-line text-ink-muted hover:border-line-strong",
              !usable && "opacity-60",
            )}
          >
            <span className={cx("size-2 rounded-full", CHANNEL_DOT[t.provider] ?? "bg-ink-subtle")} aria-hidden />
            {threadLabel(t, threads)}
            {!usable && <Lock className="size-3" aria-hidden />}
            {usable && t.reply_mode !== "open" && <Clock className="size-3" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
