"use client";

import { Check } from "lucide-react";

import { leadErrorText, useStageChange } from "@/components/lead-actions";
import { cx } from "@/lib/cx";
import { isOpen, type Lead, OPEN_STAGES, STAGE_LABEL } from "@/lib/leads";

export function StageStepper({ lead, canWrite }: { lead: Lead; canWrite: boolean }) {
  const change = useStageChange(lead);
  const current = OPEN_STAGES.indexOf(lead.stage);
  const open = isOpen(lead.stage);
  return (
    <div>
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Stage">
        {OPEN_STAGES.map((stage, i) => {
          const done = open ? i < current : lead.stage === "WON";
          const here = stage === lead.stage;
          return (
            <li key={stage}>
              <button
                type="button"
                disabled={!canWrite || !open || here || change.isPending}
                onClick={() => change.mutate({ stage })}
                aria-current={here ? "step" : undefined}
                className={cx(
                  "flex w-full flex-col items-start gap-1 rounded-control border-t-4 px-2 pt-2 pb-1 text-left text-sm transition-colors",
                  here ? "border-primary font-semibold text-primary" : done ? "border-primary/40 text-ink-muted" : "border-line text-ink-subtle",
                  canWrite && open && !here && "hover:bg-sunken",
                )}
              >
                <span className="flex items-center gap-1">
                  {done && <Check className="size-3.5" aria-hidden />}
                  {STAGE_LABEL[stage]}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {change.isError && <p className="mt-2 text-sm text-danger">{leadErrorText(change.error)}</p>}
    </div>
  );
}
