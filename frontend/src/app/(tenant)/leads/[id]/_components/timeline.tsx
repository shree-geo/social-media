"use client";

import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/atoms/button";
import { useLeadRefresh } from "@/components/lead-actions";
import { Panel } from "@/components/molecules/panel";
import { INPUT } from "@/components/pickers";
import { useDates } from "@/hooks/use-dates";
import { api } from "@/lib/api";
import { type Lead, type LeadActivity, LOST_REASON_LABEL, STAGE_LABEL } from "@/lib/leads";
import { formatMoney } from "@/lib/sales";

export function describe(a: LeadActivity, currency: string, d: { dateTime: (value: string) => string }): string {
  switch (a.event) {
    case "created":
      return "Created the lead";
    case "stage_changed":
      return `Moved from ${STAGE_LABEL[a.from_value ?? ""] ?? a.from_value} to ${STAGE_LABEL[a.to_value ?? ""] ?? a.to_value}`;
    case "assigned":
      return a.to_value ? `Gave it to ${a.to_value}` : "Removed the owner";
    case "note":
      return "Note";
    case "followup_set":
      return a.to_value ? `Follow-up set for ${d.dateTime(a.to_value)}` : "Cleared the follow-up";
    case "items_changed":
      return `Changed the products (now ${formatMoney(a.to_value, currency)})`;
    case "converted":
      return `Turned it into order ${a.to_value}`;
    case "lost":
      return `Marked lost: ${LOST_REASON_LABEL[a.to_value ?? ""] ?? a.to_value}`;
    case "reopened":
      return `Reopened as ${STAGE_LABEL[a.to_value ?? ""] ?? a.to_value}`;
  }
}

export function Timeline({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const d = useDates();
  const refresh = useLeadRefresh();
  const [text, setText] = useState("");
  const add = useMutation({
    mutationFn: () => api<Lead>("tenant", "POST", `/api/v1/leads/${lead.id}/notes`, { body: text.trim() }),
    onSuccess: () => setText(""),
    onSettled: () => refresh(lead),
  });
  return (
    <Panel title="Timeline">
      {canWrite && (
        <form
          className="mb-4 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (text.trim()) add.mutate();
          }}
        >
          <input className={INPUT} placeholder="Add a note: called, sent photos, will visit Friday…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Note" />
          <Button type="submit" size="sm" loading={add.isPending} disabled={!text.trim()}>
            Add
          </Button>
        </form>
      )}
      <ol className="space-y-3">
        {lead.activities.map((a) => (
          <li key={a.id} className="flex gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-line-strong" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-ink">
                {describe(a, lead.currency, d)}
                {a.body && a.event !== "note" && <span className="text-ink-muted"> — {a.body}</span>}
              </p>
              {a.event === "note" && a.body && <p className="mt-0.5 rounded-control bg-sunken px-3 py-2 whitespace-pre-wrap text-ink">{a.body}</p>}
              <p className="text-xs text-ink-subtle">
                {a.actor?.full_name ?? "System"} · {d.dateTime(a.created_at)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
