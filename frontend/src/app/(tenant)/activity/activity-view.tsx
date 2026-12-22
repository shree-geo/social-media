"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ClipboardList, X } from "lucide-react";
import { useState } from "react";

import { useMe } from "@/components/tenant-shell";
import { Alert, Avatar, Button, EmptyState, PageHeader, SelectField, Spinner, cx } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { ACTION_FILTERS, actionLabel, detailLines, subjectOf, type AuditItem } from "@/lib/audit";
import { adDay, bsDate, clock } from "@/lib/dates";
import type { StaffMember } from "@/lib/staff";

type AuditPage = { items: AuditItem[]; total: number; page: number; page_size: number };

const PAGE_SIZES = [10, 25, 50];
const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

/** The change itself: first lines always visible, the rest on request, so rows stay a similar height. */
function Changes({ item }: { item: AuditItem }) {
  const [all, setAll] = useState(false);
  const lines = detailLines(item);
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
        <button type="button" onClick={() => setAll((v) => !v)} className="text-primary hover:underline">
          {all ? "Show less" : `Show ${lines.length - 2} more`}
        </button>
      )}
    </div>
  );
}

/** 1 … 4 5 [6] 7 8 … 20: always the first, last and the pages around the current one. */
function pageList(current: number, last: number): (number | "gap")[] {
  const wanted = new Set([1, last, current - 1, current, current + 1].filter((n) => n >= 1 && n <= last));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

function Pager({ data, onPage, onSize }: { data: AuditPage; onPage: (n: number) => void; onSize: (n: number) => void }) {
  const last = Math.max(1, Math.ceil(data.total / data.page_size));
  const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
  const to = Math.min(data.total, data.page * data.page_size);
  return (
    <nav
      aria-label="Pages"
      className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-muted sm:flex-row"
    >
      <p className="tabular">
        Showing {from}–{to} of {data.total}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <label className="flex items-center gap-2">
          Rows
          <select
            value={data.page_size}
            onChange={(e) => onSize(Number(e.target.value))}
            className="rounded-control border border-line-strong bg-surface px-2 py-1 text-ink"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            onClick={() => onPage(data.page - 1)}
            disabled={data.page <= 1}
            aria-label="Previous page"
          />
          {pageList(data.page, last).map((n, i) =>
            n === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-ink-subtle" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === data.page ? "page" : undefined}
                className={cx(
                  "tabular min-h-9 min-w-9 rounded-control px-2 font-medium",
                  n === data.page ? "bg-primary text-on-primary" : "text-ink-muted hover:bg-sunken hover:text-ink",
                )}
              >
                {n}
              </button>
            ),
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            onClick={() => onPage(data.page + 1)}
            disabled={data.page >= last}
            aria-label="Next page"
          />
        </div>
      </div>
    </nav>
  );
}

export function ActivityView() {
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
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <PageHeader title="Activity" description="Who did what in your business, newest first." />
      {me.data && !canRead && <Alert tone="info">Only an Owner or Admin can see the activity history.</Alert>}
      {canRead && (
        <>
          <div className="mb-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <SelectField
              label="What happened"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1); // a new filter starts from the newest entries
              }}
            >
              <option value="">Everything</option>
              {ACTION_FILTERS.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.actions.map((a) => (
                    <option key={a} value={a}>
                      {actionLabel(a)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            <SelectField
              label="Who did it"
              value={person}
              onChange={(e) => {
                setPerson(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Anyone</option>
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
                Clear filters
              </Button>
            )}
          </div>

          {log.isLoading && <Spinner />}
          {log.isError && <Alert>{message(log.error)}</Alert>}
          {data && data.total === 0 && (
            <div className="rounded-panel border border-line bg-surface">
              <EmptyState icon={ClipboardList} title={filtered ? "No matching activity" : "Nothing here yet"}>
                {filtered ? "Try a different filter." : "Changes made by you and your team will show up here."}
              </EmptyState>
            </div>
          )}
          {data && data.total > 0 && (
            <div className="overflow-hidden rounded-panel border border-line bg-surface">
              <div className={cx("overflow-x-auto transition-opacity", log.isPlaceholderData && "opacity-60")}>
                <table className="w-full min-w-[720px] text-left">
                  <thead className="border-b border-line bg-sunken/60 text-sm text-ink-muted">
                    <tr>
                      <th scope="col" className="w-44 px-4 py-3 font-medium">When</th>
                      <th scope="col" className="w-52 px-4 py-3 font-medium">Who</th>
                      <th scope="col" className="px-4 py-3 font-medium">What happened</th>
                      <th scope="col" className="px-4 py-3 font-medium">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => {
                      const subject = subjectOf(item);
                      return (
                        <tr key={item.id} className="border-b border-line align-top last:border-b-0">
                          <td className="px-4 py-3" title={`${adDay(item.created_at)}, ${clock(item.created_at)}`}>
                            <p className="tabular text-ink">{bsDate(item.created_at)}</p>
                            <p className="tabular text-sm text-ink-muted">{clock(item.created_at)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="flex items-center gap-2">
                              <Avatar name={item.actor_name} size="sm" />
                              <span className="min-w-0 break-words text-ink">{item.actor_name}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink">{actionLabel(item.action)}</p>
                            {subject && <p className="text-sm text-ink-muted">{subject}</p>}
                          </td>
                          <td className="px-4 py-3">
                            <Changes item={item} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pager
                data={data}
                onPage={(n) => setPage(n)}
                onSize={(n) => {
                  setPageSize(n);
                  setPage(1);
                }}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
