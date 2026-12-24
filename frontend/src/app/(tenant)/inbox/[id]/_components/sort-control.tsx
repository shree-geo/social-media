"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { useLeadRefresh } from "@/components/lead-actions";
import { useLabels } from "@/hooks/use-labels";
import { api, ApiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import type { ConversationItem } from "@/lib/inbox";

export const SORTS = ["lead", "support", "spam"] as const;

/** Say what this chat is in one tap; tap the current choice again to clear it. */
export function SortControl({ conversation }: { conversation: ConversationItem }) {
  const t = useTranslations("Inbox");
  const labels = useLabels();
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
      <div className="inline-flex overflow-hidden rounded-control border border-line-strong" role="group" aria-label={t("sortThisChat")}>
        {SORTS.map((o, i) => {
          const on = current === o;
          return (
            <button
              key={o}
              type="button"
              aria-pressed={on}
              disabled={classify.isPending || (o !== "lead" && !!conversation.open_lead)}
              onClick={() => classify.mutate(on ? null : o)}
              title={on ? t("markedAs", { label: labels.classification(o) }) : t("markAs", { label: labels.classification(o) })}
              className={cx(
                "px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed sm:px-3 sm:text-sm",
                i > 0 && "border-l border-line-strong",
                on ? "bg-stage-confirmed-soft text-stage-confirmed" : "text-ink-muted hover:bg-sunken hover:text-ink",
              )}
            >
              {labels.classification(o)}
            </button>
          );
        })}
      </div>
      {classify.error && <span className="text-sm text-danger">{classify.error instanceof ApiError ? classify.error.message : t("couldntSave")}</span>}
    </div>
  );
}
