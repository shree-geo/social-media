"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClipboardList, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { SelectField } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Pager, type PageInfo } from "@/components/pager";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useMe } from "@/components/tenant-shell";
import { useAuditText } from "@/hooks/use-audit";
import { useDates } from "@/hooks/use-dates";
import { ApiError, api } from "@/lib/api";
import { ACTION_FILTERS, detailLines, subjectOf, type AuditItem } from "@/lib/audit";
import { clock } from "@/lib/dates";
import type { StaffMember } from "@/lib/staff";

type AuditPage = PageInfo & { items: AuditItem[] };

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("Audit");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

/** The change itself: first lines always visible, the rest on request, so rows stay a similar height. */
function Changes({ item }: { item: AuditItem }) {
  const t = useTranslations("Audit");
  const { words } = useAuditText();
  const [all, setAll] = useState(false);
  const lines = detailLines(item, words);
  if (lines.length === 0) return <span className="text-ink-subtle">–</span>;
  const shown = all ? lines : lines.slice(0, 2);
  return (
    <div className="space-y-0.5 text-sm text-ink-muted">
      {shown.map((l) => (
        <p key={l} className="break-words">
          {l}
        </p>
      ))}
      {lines.length > 2 && (
        <Button variant="quiet" size="sm" onClick={() => setAll((v) => !v)}>
          {all ? t("showLess") : t("showMore", { count: lines.length - 2 })}
        </Button>
      )}
    </div>
  );
}

export function ActivityView() {
  const t = useTranslations("Audit");
  const message = useMessage();
  const { actionLabel, groupLabel } = useAuditText();
  const d = useDates();
  const me = useMe();
  const canRead = me.data?.permissions.includes("audit.read") ?? false;
  const [action, setAction] = useState("");
  const [person, setPerson] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const staff = useQuery({
    queryKey: ["staff"],
    queryFn: () => api<StaffMember[]>("tenant", "GET", "/api/v1/users"),
    enabled: canRead && (me.data?.permissions.includes("user.manage") ?? false),
  });
  const log = useQuery({
    queryKey: ["audit-logs", action, person, page, pageSize],
    enabled: canRead,
    placeholderData: keepPreviousData, // keep the old rows on screen while the next page loads
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      if (action) params.set("action", action);
      if (person) params.set("actor_id", person);
      return api<AuditPage>("tenant", "GET", `/api/v1/audit-logs?${params}`);
    },
  });
  const filtered = Boolean(action || person);
  const data = log.data;

  return (
    <PageFrame width="full">
      <PageHeader title={t("title")} description={t("description")} />
      {me.data && !canRead && <Alert tone="info">{t("onlyOwner")}</Alert>}
      {canRead && (
        <>
          <div className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <SelectField
              label={t("whatHappened")}
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1); // a new filter starts from the newest entries
              }}
            >
              <option value="">{t("everything")}</option>
              {ACTION_FILTERS.map((g) => (
                <optgroup key={g.group} label={groupLabel(g.group)}>
                  {g.actions.map((a) => (
                    <option key={a} value={a}>
                      {actionLabel(a)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            <SelectField
              label={t("whoDidIt")}
              value={person}
              onChange={(e) => {
                setPerson(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("anyone")}</option>
              {(staff.data ?? []).map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name}
                </option>
              ))}
            </SelectField>
            {filtered && (
              <Button
                variant="ghost"
                icon={X}
                onClick={() => {
                  setAction("");
                  setPerson("");
                  setPage(1);
                }}
              >
                {t("clearFilters")}
              </Button>
            )}
          </div>

          {log.isPending && <Spinner />}
          {log.isError && <Alert>{message(log.error)}</Alert>}
          {data && data.total === 0 && (
            <div className="rounded-panel border border-line bg-surface">
              <EmptyState icon={ClipboardList} title={filtered ? t("noMatch") : t("nothingYet")}>
                {filtered ? t("tryFilter") : t("willShow")}
              </EmptyState>
            </div>
          )}
          {data && data.total > 0 && (
            <TableCard
              label={t("tableLabel")}
              dimmed={log.isPlaceholderData}
              footer={
                <Pager data={data} onPage={(n) => setPage(n)} onSize={(n) => { setPageSize(n); setPage(1); }} />
              }
            >
                <Table minWidth={720}>
                  <Thead>
                    <Tr>
                      <Th className="w-44">{t("colWhen")}</Th>
                      <Th className="w-52">{t("colWho")}</Th>
                      <Th>{t("colWhat")}</Th>
                      <Th>{t("colChange")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {data.items.map((item) => {
                      const subject = subjectOf(item);
                      return (
                        <Tr key={item.id}>
                          <Td title={`${d.adDay(item.created_at)}, ${clock(item.created_at)}`}>
                            <p className="tabular text-ink">{d.bsDate(item.created_at)}</p>
                            <p className="tabular text-sm text-ink-muted">{clock(item.created_at)}</p>
                          </Td>
                          <Td>
                            <span className="flex items-center gap-2">
                              <Avatar name={item.actor_name} size="sm" />
                              <span className="min-w-0 break-words text-ink">{item.actor_name}</span>
                            </span>
                          </Td>
                          <Td>
                            <p className="font-medium text-ink">{actionLabel(item.action)}</p>
                            {subject && <p className="text-sm text-ink-muted">{subject}</p>}
                          </Td>
                          <Td>
                            <Changes item={item} />
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
            </TableCard>
          )}
        </>
      )}
    </PageFrame>
  );
}
