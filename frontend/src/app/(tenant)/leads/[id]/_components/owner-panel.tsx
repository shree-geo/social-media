"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { useLeadError, useLeadRefresh } from "@/components/lead-actions";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import { INPUT } from "@/components/pickers";
import { useMe } from "@/components/tenant-shell";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { usePatch } from "@/hooks/use-lead-patch";
import { api } from "@/lib/api";
import { isOpen, type Lead, type StaffMember } from "@/lib/leads";

const LEAD_SOURCES = ["tiktok", "facebook_post", "instagram", "referral", "walk_in", "other"];

export function OwnerPanel({ lead }: { lead: Lead }) {
  const t = useTranslations("Leads");
  const labels = useLabels();
  const errorText = useLeadError();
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
    <Panel title={t("details")}>
      {(assign.isError || patch.isError) && <Alert tone="error">{errorText(assign.error ?? patch.error)}</Alert>}
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-ink-muted">{t("whoFollowsUp")}</dt>
          <dd className="mt-1">
            {canAssign && open ? (
              <select
                className={INPUT}
                value={lead.assigned_to?.id ?? ""}
                disabled={assign.isPending}
                onChange={(e) => assign.mutate(e.target.value || null)}
                aria-label={t("whoFollowsUp")}
              >
                <option value="">{t("nobodyYet")}</option>
                {staff.data?.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.full_name}
                    {s.user_id === me.data?.user_id ? t("you") : ""}
                  </option>
                ))}
              </select>
            ) : (
              <span className="flex items-center gap-2 text-base text-ink">
                {lead.assigned_to?.full_name ?? t("nobodyYet")}
                {!lead.assigned_to && canWrite && open && (
                  <Button size="sm" variant="secondary" loading={assign.isPending} onClick={() => assign.mutate(me.data?.user_id ?? null)}>
                    {t("takeIt")}
                  </Button>
                )}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("cameBy")}</dt>
          <dd className="text-base text-ink">{labels.channel(lead.source_channel)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("howTheyFound")}</dt>
          <dd className="mt-1">
            {canWrite && open ? (
              <select className={INPUT} value={lead.lead_source ?? ""} onChange={(e) => patch.mutate({ lead_source: e.target.value || null })} aria-label={t("howTheyFound")}>
                <option value="">{t("dontKnow")}</option>
                {LEAD_SOURCES.map((value) => (
                  <option key={value} value={value}>
                    {labels.leadSource(value)}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-base text-ink">{lead.lead_source ? labels.leadSource(lead.lead_source) : t("dontKnow")}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("created")}</dt>
          <dd className="text-base text-ink">
            {d.dateTime(lead.created_at)}
            {lead.created_by && <span className="text-ink-muted">{t("createdBy", { name: lead.created_by.full_name })}</span>}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}
