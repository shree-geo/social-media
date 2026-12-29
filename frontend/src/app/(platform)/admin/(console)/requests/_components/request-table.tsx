"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Chip } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { FilterBar } from "@/components/molecules/filter-bar";
import { Pager } from "@/components/pager";
import { Table, TableCard, Tbody, Th, Thead, Tr } from "@/components/table";
import { useAdminText } from "@/hooks/use-admin-text";
import { REQUESTS_KEY } from "@/hooks/use-waiting-requests";
import { api } from "@/lib/api";
import type { RequestPage } from "@/lib/platform";

/** The list both tabs share: status chips, the table, its pages, and what to say when it is empty. */
export function RequestTable<Row extends { id: string }, Filter extends string>({
  path,
  label,
  filters,
  columns,
  row,
}: {
  path: "contact-requests" | "deletion-requests";
  label: string;
  /** The first one is chosen at the start, and holds what still needs someone. */
  filters: readonly { key: Filter; label: string }[];
  columns: string[];
  row: (item: Row) => ReactNode;
}) {
  const t = useTranslations("AdminForms");
  const { errorText } = useAdminText();
  const [filter, setFilter] = useState(filters[0].key);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const list = useQuery({
    queryKey: [REQUESTS_KEY, path, filter, page, pageSize],
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    queryFn: () => api<RequestPage<Row>>("platform", "GET", `/api/v1/platform/${path}?status=${filter}&page=${page}&page_size=${pageSize}`),
  });
  const data = list.data;
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / data.page_size));

  return (
    <>
      <FilterBar>
        {filters.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => { setFilter(f.key); setPage(1); }}>
            {f.label}
          </Chip>
        ))}
      </FilterBar>
      {list.isPending && <Spinner />}
      {list.isError && <Alert>{errorText(list.error)}</Alert>}
      {data?.total === 0 && (
        <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          {filter === filters[0].key ? t("rq_noneWaiting") : t("rq_none")}
        </div>
      )}
      {data && data.total > 0 && (
        <TableCard label={label} dimmed={list.isPlaceholderData} footer={<Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />}>
          <Table minWidth={680}>
            <Thead>
              <Tr>
                {columns.map((name) => <Th key={name}>{name}</Th>)}
                <Th><span className="sr-only">{t("rq_colAction")}</span></Th>
              </Tr>
            </Thead>
            <Tbody>{data.items.map(row)}</Tbody>
          </Table>
        </TableCard>
      )}
    </>
  );
}
