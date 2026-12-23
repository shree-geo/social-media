"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Pager } from "@/components/pager";
import { Alert, Button, PageHeader, Spinner, cx } from "@/components/ui";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { dateTime } from "@/lib/dates";
import type { WebhookEventItem, WebhookEventPage } from "@/lib/platform";
import { useRouter } from "next/navigation";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

const PROVIDER: Record<string, string> = { whatsapp: "WhatsApp", messenger: "Messenger", instagram: "Instagram" };

function RetryCell({ item, onDone, onError }: { item: WebhookEventItem; onDone: () => void; onError: (m: string) => void }) {
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const retry = useMutation({
    mutationFn: () => api("platform", "POST", `/api/v1/platform/webhook-events/${item.id}/retry`),
    onSuccess: () => {
      setAsking(false);
      onDone();
      void qc.invalidateQueries({ queryKey: ["platform-deliveries"] });
    },
    onError: (e) => {
      setAsking(false);
      onError(message(e));
      void qc.invalidateQueries({ queryKey: ["platform-deliveries"] });
    },
  });
  if (!asking) {
    return (
      <Button size="sm" variant="secondary" onClick={() => setAsking(true)}>
        Send again
      </Button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink">Process this message again? It gets a fresh set of attempts.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={retry.isPending} onClick={() => retry.mutate()}>
          Yes, process it
        </Button>
        <Button size="sm" variant="ghost" disabled={retry.isPending} onClick={() => setAsking(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function DeliveriesView() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  const isSupport = me.data?.role === "PLATFORM_SUPPORT";
  const list = useQuery({
    queryKey: ["platform-deliveries", page, pageSize],
    enabled: me.data !== undefined && !isSupport,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    queryFn: () => api<WebhookEventPage>("platform", "GET", `/api/v1/platform/webhook-events?page=${page}&page_size=${pageSize}`),
  });
  useEffect(() => {
    if (isSupport) router.replace("/admin/tenants");
  }, [isSupport, router]);

  const data = list.data;
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / data.page_size));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Failed incoming messages"
        description="Messages from WhatsApp, Messenger or Instagram that we received but couldn't process after several tries."
      />
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      {list.isLoading && <Spinner />}
      {list.isError && <Alert>{message(list.error)}</Alert>}
      {data && data.total === 0 && (
        <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          Nothing has given up. Every incoming message was processed.
        </div>
      )}
      {data && data.total > 0 && (
        <div className="overflow-hidden rounded-panel border border-line bg-surface">
          <div className={cx("overflow-x-auto transition-opacity", list.isPlaceholderData && "opacity-60")}>
            <table className="w-full min-w-[860px] text-left">
              <thead className="border-b border-line bg-sunken/60 text-sm text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Received</th>
                  <th scope="col" className="px-4 py-3 font-medium">From</th>
                  <th scope="col" className="px-4 py-3 font-medium">Business</th>
                  <th scope="col" className="px-4 py-3 font-medium">What went wrong</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className="border-b border-line align-top last:border-b-0">
                    <td className="tabular whitespace-nowrap px-4 py-3 text-sm text-ink-muted">{dateTime(item.received_at)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{PROVIDER[item.provider] ?? item.provider}</p>
                      {item.event_type && <p className="text-xs text-ink-subtle">{item.event_type}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {item.tenant_id ? (
                        <Link href={`/admin/tenants/${item.tenant_id}`} className="text-primary hover:underline">
                          {item.business_name}
                        </Link>
                      ) : (
                        <span className="text-ink-subtle">Not known</span>
                      )}
                    </td>
                    <td className="max-w-md px-4 py-3 text-sm">
                      <p className="break-words text-ink">{item.error_message ?? "No reason was recorded."}</p>
                      <p className="text-xs text-ink-subtle">Tried {item.retry_count} times</p>
                    </td>
                    <td className="px-4 py-3">
                      <RetryCell
                        item={item}
                        onDone={() => setNote({ tone: "success", text: "Sent for processing again. It will leave this list once it succeeds." })}
                        onError={(m) => setNote({ tone: "error", text: m })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />
        </div>
      )}
    </div>
  );
}
