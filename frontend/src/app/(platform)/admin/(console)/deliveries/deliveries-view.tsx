"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Pager } from "@/components/pager";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { dateTime } from "@/lib/dates";
import type { WebhookEventItem, WebhookEventPage } from "@/lib/platform";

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
    <PageFrame as="div" width="wide">
      <PageHeader
        title="Failed incoming messages"
        description="Messages from WhatsApp, Messenger or Instagram that we received but couldn't process after several tries."
      />
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      {list.isPending && <Spinner />}
      {list.isError && <Alert>{message(list.error)}</Alert>}
      {data && data.total === 0 && (
        <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          Nothing has given up. Every incoming message was processed.
        </div>
      )}
      {data && data.total > 0 && (
        <TableCard
          label="Messages that could not be processed"
          dimmed={list.isPlaceholderData}
          footer={
            <Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />
          }
        >
            <Table minWidth={860}>
              <Thead>
                <Tr>
                  <Th>Received</Th>
                  <Th>From</Th>
                  <Th>Business</Th>
                  <Th>What went wrong</Th>
                  <Th>Action</Th>
                </Tr>
              </Thead>
              <Tbody>
                {data.items.map((item) => (
                  <Tr key={item.id}>
                    <Td numeric className="whitespace-nowrap text-sm text-ink-muted">{dateTime(item.received_at)}</Td>
                    <Td>
                      <p className="font-medium text-ink">{PROVIDER[item.provider] ?? item.provider}</p>
                      {item.event_type && <p className="text-xs text-ink-subtle">{item.event_type}</p>}
                    </Td>
                    <Td className="text-sm">
                      {item.tenant_id ? (
                        <Link href={`/admin/tenants/${item.tenant_id}`} className="text-primary hover:underline">
                          {item.business_name}
                        </Link>
                      ) : (
                        <span className="text-ink-subtle">Not known</span>
                      )}
                    </Td>
                    <Td className="max-w-md text-sm">
                      <p className="break-words text-ink">{item.error_message ?? "No reason was recorded."}</p>
                      <p className="text-xs text-ink-subtle">Tried {item.retry_count} times</p>
                    </Td>
                    <Td>
                      <RetryCell
                        item={item}
                        onDone={() => setNote({ tone: "success", text: "Sent for processing again. It will leave this list once it succeeds." })}
                        onError={(m) => setNote({ tone: "error", text: m })}
                      />
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
        </TableCard>
      )}
    </PageFrame>
  );
}
