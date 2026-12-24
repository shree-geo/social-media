"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { Button } from "@/components/atoms/button";
import { leadErrorText, useLeadRefresh } from "@/components/lead-actions";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import { INPUT } from "@/components/pickers";
import { useMe } from "@/components/tenant-shell";
import { useDates } from "@/hooks/use-dates";
import { usePatch } from "@/hooks/use-lead-patch";
import { api } from "@/lib/api";
import { isOpen, type Lead, type StaffMember } from "@/lib/leads";
import { LEAD_LABEL, SOURCE_LABEL } from "@/lib/sales";

export function OwnerPanel({ lead }: { lead: Lead }) {
  const d = useDates();
  const me = useMe();
  const refresh = useLeadRefresh();
  const canAssign = me.data?.permissions.includes("lead.assign") ?? false;
  const canWrite = me.data?.permissions.includes("lead.write") ?? false;
  const staff = useQuery({
    queryKey: ["lead-staff"],
    queryFn: () => api<StaffMember[]>("tenant", "GET", "/api/v1/leads/staff"),
    enabled: canAssign,
  });
  const assign = useMutation({
    mutationFn: (userId: string | null) => api<Lead>("tenant", "POST", `/api/v1/leads/${lead.id}/assign`, { user_id: userId }),
    onSettled: () => refresh(lead),
  });
  const patch = usePatch(lead);
  const open = isOpen(lead.stage);
  return (
    <Panel title="Details">
      {(assign.isError || patch.isError) && <Alert tone="error">{leadErrorText(assign.error ?? patch.error)}</Alert>}
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-ink-muted">Who follows up</dt>
          <dd className="mt-1">
            {canAssign && open ? (
              <select
                className={INPUT}
                value={lead.assigned_to?.id ?? ""}
                disabled={assign.isPending}
                onChange={(e) => assign.mutate(e.target.value || null)}
                aria-label="Who follows up"
              >
                <option value="">Nobody yet</option>
                {staff.data?.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.full_name}
                    {s.user_id === me.data?.user_id ? " (you)" : ""}
                  </option>
                ))}
              </select>
            ) : (
              <span className="flex items-center gap-2 text-base text-ink">
                {lead.assigned_to?.full_name ?? "Nobody yet"}
                {!lead.assigned_to && canWrite && open && (
                  <Button size="sm" variant="secondary" loading={assign.isPending} onClick={() => assign.mutate(me.data?.user_id ?? null)}>
                    Take it
                  </Button>
                )}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Came by</dt>
          <dd className="text-base text-ink">{SOURCE_LABEL[lead.source_channel] ?? lead.source_channel}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">How they found you</dt>
          <dd className="mt-1">
            {canWrite && open ? (
              <select className={INPUT} value={lead.lead_source ?? ""} onChange={(e) => patch.mutate({ lead_source: e.target.value || null })} aria-label="How they found you">
                <option value="">Don&apos;t know</option>
                {Object.entries(LEAD_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-base text-ink">{lead.lead_source ? LEAD_LABEL[lead.lead_source] : "Don't know"}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Created</dt>
          <dd className="text-base text-ink">
            {d.dateTime(lead.created_at)}
            {lead.created_by && <span className="text-ink-muted"> by {lead.created_by.full_name}</span>}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
