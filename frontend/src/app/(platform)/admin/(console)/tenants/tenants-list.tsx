"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { buttonClass } from "@/components/atoms/button";
import { Chip } from "@/components/atoms/button";
import { SubscriptionPill } from "@/components/atoms/pill";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { api } from "@/lib/api";
import { adDay } from "@/lib/dates";
import type { TenantListItem } from "@/lib/platform";

const FILTERS = [
  { key: "all", label: "f_all", test: () => true },
  {
    key: "renewals",
    label: "f_renewals",
    test: (t: TenantListItem) => t.days_remaining !== null && t.days_remaining >= 0 && t.days_remaining <= 30,
  },
  { key: "lapsed", label: "f_lapsed", test: (t: TenantListItem) => t.subscription_status === "GRACE" || t.subscription_status === "EXPIRED" },
  { key: "suspended", label: "f_suspended", test: (t: TenantListItem) => t.subscription_status === "SUSPENDED" },
] as const;

function daysLeft(t: TenantListItem, say: (key: "daysAgo" | "today" | "daysShort", count?: number) => string): { text: string; urgent: boolean } {
  if (t.days_remaining === null) return { text: "", urgent: false };
  if (t.days_remaining < 0) return { text: say("daysAgo", -t.days_remaining), urgent: true };
  if (t.days_remaining === 0) return { text: say("today"), urgent: true };
  return { text: say("daysShort", t.days_remaining), urgent: t.days_remaining <= 15 };
}

export function TenantsList() {
  const t = useTranslations("Admin");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const tenants = useQuery({
    queryKey: ["platform-tenants"],
    queryFn: () => api<TenantListItem[]>("platform", "GET", "/api/v1/platform/tenants?limit=100"),
  });
  const all = tenants.data ?? [];
  const active = FILTERS.find((f) => f.key === filter)!;
  const rows = all.filter(active.test);

  return (
    <PageFrame as="div" width="full">
      <PageHeader
        title={t("tnTitle")}
        description={t("tnDesc")}
        actions={
          <Link
            href="/admin/tenants/new"
            className={buttonClass("primary")}
          >
            <Plus className="size-4" aria-hidden />
            {t("addBusiness")}
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("filter")}>
        {FILTERS.map((f) => {
          const count = all.filter(f.test).length;
          return (
            <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
              {t(f.label)}
              <span className="tabular text-xs">{count}</span>
            </Chip>
          );
        })}
      </div>

      {tenants.isPending ? null : all.length === 0 ? (
        <div className="rounded-panel border border-line bg-surface">
          <EmptyState
            icon={Building2}
            title={t("noBusinesses")}
            action={
              <Link href="/admin/tenants/new" className="font-medium text-primary hover:underline">
                {t("addFirst")}
              </Link>
            }
          >
            {t("noBusinessesBody")}
          </EmptyState>
        </div>
      ) : (
        <TableCard label={t("tableBusinesses")}>
          <Table minWidth={680}>
            <Thead>
              <Tr>
                <Th>{t("colBusiness")}</Th>
                <Th>{t("colPackage")}</Th>
                <Th>{t("colStatus")}</Th>
                <Th>{t("colRenews")}</Th>
                <Th align="right">{t("colTimeLeft")}</Th>
                <Th><span className="sr-only">{t("colActions")}</span></Th>
              </Tr>
            </Thead>
            <Tbody>
              {rows.map((row) => {
                const left = daysLeft(row, (key, count) => t(key, { count: count ?? 0 }));
                return (
                  <Tr key={row.tenant_id}>
                    <Td>
                      <Link href={`/admin/tenants/${row.tenant_id}`} className="font-medium text-primary hover:underline">
                        {row.business_name}
                      </Link>
                      <p className="text-xs text-ink-subtle">{t("joined", { date: adDay(row.created_at) })}</p>
                    </Td>
                    <Td className="text-ink-muted">{row.plan_code?.replace(/^PLAN_/, "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase()) ?? t("none")}</Td>
                    <Td>
                      <SubscriptionPill status={row.subscription_status} />
                    </Td>
                    <Td numeric className="text-ink-muted">
                      {row.expiry_date ? adDay(row.expiry_date) : t("none")}
                    </Td>
                    <Td align="right" numeric className={left.urgent ? "font-semibold text-attention-ink" : "text-ink-muted"}>
                      {left.text}
                    </Td>
                    <Td align="right">
                      <Link
                        href={`/admin/tenants/${row.tenant_id}`}
                        className="inline-flex min-h-9 items-center rounded-control border border-line-strong px-3 text-sm font-medium text-ink hover:bg-sunken"
                      >
                        {t("manage")}
                      </Link>
                    </Td>
                  </Tr>
                );
              })}
              {rows.length === 0 && (
                <Tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                    {t("noneInList")}
                  </td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableCard>
      )}
    </PageFrame>
  );
}
