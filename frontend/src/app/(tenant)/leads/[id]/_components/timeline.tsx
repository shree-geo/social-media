"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/atoms/button";
import { useLeadRefresh } from "@/components/lead-actions";
import { Panel } from "@/components/molecules/panel";
import { INPUT } from "@/components/pickers";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { api } from "@/lib/api";
import { type Lead, type LeadActivity } from "@/lib/leads";
import { formatMoney } from "@/lib/sales";

/** The sentence for one event on a lead's timeline, in the chosen language. */
export function useDescribe() {
  const t = useTranslations("Leads");
  const labels = useLabels();
  const d = useDates();
  return (a: LeadActivity, currency: string): string => {
    switch (a.event) {
      case "created":
        return t("evCreated");
      case "stage_changed":
        return t("evStage", { from: labels.stage(a.from_value ?? ""), to: labels.stage(a.to_value ?? "") });
      case "assigned":
        return a.to_value ? t("evAssigned", { name: a.to_value }) : t("evUnassigned");
      case "note":
        return t("evNote");
      case "followup_set":
        return a.to_value ? t("evFollowupSet", { when: d.dateTime(a.to_value) }) : t("evFollowupCleared");
      case "items_changed":
        return t("evItems", { value: formatMoney(a.to_value, currency) });
      case "converted":
        return t("evConverted", { order: a.to_value ?? "" });
      case "lost":
        return t("evLost", { reason: labels.lostReason(a.to_value ?? "") });
      case "reopened":
        return t("evReopened", { stage: labels.stage(a.to_value ?? "") });
    }
  };
}

export function Timeline({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const t = useTranslations("Leads");
  const tCommon = useTranslations("Common");
  const describe = useDescribe();
  const d = useDates();
  const refresh = useLeadRefresh();
  const [text, setText] = useState("");
  const add = useMutation({
    mutationFn: () => api<Lead>("tenant", "POST", `/api/v1/leads/${lead.id}/notes`, { body: text.trim() }),
    onSuccess: () => setText(""),
    onSettled: () => refresh(lead),
  });
  return (
    <Panel title={t("timeline")}>
      {canWrite && (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (text.trim()) add.mutate();
          }}
        >
          <input className={INPUT} placeholder={t("notePlaceholder")} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("noteLabel")} />
          <Button type="submit" size="sm" loading={add.isPending} disabled={!text.trim()}>
            {tCommon("add")}
          </Button>
        </form>
      )}
      <ol className="space-y-3">
        {lead.activities.map((a) => (
          <li key={a.id} className="flex gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-line-strong" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-ink">
                {describe(a, lead.currency)}
                {a.body && a.event !== "note" && <span className="text-ink-muted"> — {a.body}</span>}
              </p>
              {a.event === "note" && a.body && <p className="mt-0.5 rounded-control bg-sunken px-3 py-2 whitespace-pre-wrap text-ink">{a.body}</p>}
              <p className="text-xs text-ink-subtle">
                {a.actor?.full_name ?? t("system")} · {d.dateTime(a.created_at)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
