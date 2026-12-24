"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useLeadRefresh } from "@/components/lead-actions";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import type { ConversationItem } from "@/lib/inbox";
import { LABEL_TEXT } from "@/lib/leads";

export const SORTS = [
  { key: "lead", label: "Lead" },
  { key: "support", label: "Support" },
  { key: "spam", label: "Spam" },
] as const;

/** Say what this chat is in one tap; tap the current choice again to clear it. */
export function SortControl({ conversation }: { conversation: ConversationItem }) {
  const refresh = useLeadRefresh();
  const queryClient = useQueryClient();
  const classify = useMutation({
    mutationFn: (label: string | null) =>
      api<ConversationItem>("tenant", "POST", `/api/v1/conversations/${conversation.id}/classify`, { label }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["conversation", conversation.id], updated);
      refresh();
    },
  });
  const current = conversation.open_lead ? "lead" : conversation.classification;
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex overflow-hidden rounded-control border border-line-strong" role="group" aria-label="Sort this chat">
        {SORTS.map((o, i) => {
          const on = current === o.key;
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              disabled={classify.isPending || (o.key !== "lead" && !!conversation.open_lead)}
              onClick={() => classify.mutate(on ? null : o.key)}
              title={on ? `Marked as ${LABEL_TEXT[o.key]}. Tap again to clear.` : `Mark as ${LABEL_TEXT[o.key]}`}
              className={cx(
                "px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed sm:px-3 sm:text-sm",
                i > 0 && "border-l border-line-strong",
                on ? "bg-stage-confirmed-soft text-stage-confirmed" : "text-ink-muted hover:bg-sunken hover:text-ink",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {classify.error && <span className="text-sm text-danger">{classify.error instanceof ApiError ? classify.error.message : "Couldn't save."}</span>}
    </div>
  );
}
