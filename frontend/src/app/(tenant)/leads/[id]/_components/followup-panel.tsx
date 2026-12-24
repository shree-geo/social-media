"use client";

import { CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { useLeadError } from "@/components/lead-actions";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import { INPUT } from "@/components/pickers";
import { usePatch } from "@/hooks/use-lead-patch";
import { useTimeText } from "@/hooks/use-time-text";
import { cx } from "@/lib/cx";
import { followupPresets, fromLocalInput, isOpen, type Lead, toLocalInput } from "@/lib/leads";

export function FollowupPanel({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const t = useTranslations("Leads");
  const tCommon = useTranslations("Common");
  const errorText = useLeadError();
  const time = useTimeText();
  const patch = usePatch(lead);
  const [custom, setCustom] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const due = time.followup(lead.next_followup_at);
  const open = isOpen(lead.stage);
  return (
    <Panel title={t("nextFollowup")}>
      {patch.isError && <Alert tone="error">{errorText(patch.error)}</Alert>}
      {due ? (
        <p className={cx("flex items-center gap-2 text-lg", due.overdue ? "font-semibold text-danger" : "text-ink")}>
          <CalendarClock className="size-5" aria-hidden />
          {due.overdue ? t("overdueColon", { text: due.text }) : due.text}
        </p>
      ) : (
        <p className="text-ink-muted">{open ? t("noFollowup") : t("closedNoFollowup")}</p>
      )}
      {lead.followup_note && <p className="mt-1 text-sm text-ink-muted">{lead.followup_note}</p>}
      {canWrite && open && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {followupPresets().map((p) => (
              <Button key={p.key} size="sm" variant="secondary" loading={patch.isPending && patch.variables?.next_followup_at === p.value} onClick={() => patch.mutate({ next_followup_at: p.value })}>
                {t(`preset_${p.key}`)}
              </Button>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setCustom((c) => !c)}>
              {t("pickTime")}
            </Button>
            {lead.next_followup_at && (
              <Button size="sm" variant="ghost" onClick={() => patch.mutate({ next_followup_at: null })}>
                {tCommon("clear")}
              </Button>
            )}
          </div>
          {custom && (
            <input
              type="datetime-local"
              className={cx(INPUT, "mt-2")}
              defaultValue={toLocalInput(lead.next_followup_at)}
              onBlur={(e) => e.target.value && patch.mutate({ next_followup_at: fromLocalInput(e.target.value) })}
              aria-label={t("followupTime")}
            />
          )}
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (note !== null) patch.mutate({ followup_note: note.trim() || null }, { onSuccess: () => setNote(null) });
            }}
          >
            <input className={INPUT} placeholder={t("followupNotePlaceholder")} value={note ?? lead.followup_note ?? ""} onChange={(e) => setNote(e.target.value)} aria-label={t("followupNote")} />
            {note !== null && (
              <Button type="submit" size="sm" loading={patch.isPending}>
                {tCommon("save")}
              </Button>
            )}
          </form>
        </>
      )}
    </Panel>
  );
}
