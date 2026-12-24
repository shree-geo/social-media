"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MailCheck, RotateCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ChannelTag } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Pager } from "@/components/pager";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useMe } from "@/components/tenant-shell";
import { useDates } from "@/hooks/use-dates";
import { ApiError, api } from "@/lib/api";
import { clock } from "@/lib/dates";
import type { UndeliveredItem, UndeliveredPage } from "@/lib/undelivered";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function Action({ item, canSend, onSent, onError }: { item: UndeliveredItem; canSend: boolean; onSent: (name: string) => void; onError: (m: string) => void }) {
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const retry = useMutation({
    mutationFn: () => api("tenant", "POST", `/api/v1/undelivered-messages/${item.id}/retry`, { confirmed: item.may_have_been_delivered }),
    onSuccess: () => {
      setAsking(false);
      onSent(item.customer_name);
      void qc.invalidateQueries({ queryKey: ["undelivered"] });
    },
    onError: (e) => {
      setAsking(false);
      onError(message(e));
      void qc.invalidateQueries({ queryKey: ["undelivered"] }); // someone else may have sent it already
    },
  });

  const chat = (
    <Link href={`/inbox/${item.conversation_id}`} className="text-sm text-primary hover:underline">
      Open chat
    </Link>
  );
  if (item.blocked_reason) {
    return (
      <div className="space-y-1">
        <p className="text-sm text-attention-ink">{item.blocked_reason}</p>
        {chat}
      </div>
    );
  }
  if (!canSend) return <div>{chat}</div>;
  if (asking) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-ink">
          This may already have reached {item.customer_name}. Check the chat first. Send it again anyway?
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" loading={retry.isPending} onClick={() => retry.mutate()}>
            Yes, send it again
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking(false)} disabled={retry.isPending}>
            Cancel
          </Button>
          {chat}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        size="sm"
        variant="secondary"
        icon={RotateCw}
        loading={retry.isPending}
        onClick={() => (item.may_have_been_delivered ? setAsking(true) : retry.mutate())}
      >
        Send again
      </Button>
      {chat}
    </div>
  );
}

export function NotSentView() {
  const d = useDates();
  const me = useMe();
  const canRead = me.data?.permissions.includes("conversation.read") ?? false;
  const canSend = me.data?.permissions.includes("conversation.write") ?? false;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const list = useQuery({
    queryKey: ["undelivered", page, pageSize],
    enabled: canRead,
    placeholderData: keepPreviousData,
    queryFn: () => api<UndeliveredPage>("tenant", "GET", `/api/v1/undelivered-messages?page=${page}&page_size=${pageSize}`),
  });
  const data = list.data;
  // The last row of the last page was just sent: step back so the table isn't left on an empty page.
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / data.page_size));

  return (
    <PageFrame width="wide">
      <PageHeader title="Not sent" description="Replies that didn't reach the customer. Send them again, or open the chat." />
      {me.data && !canRead && <Alert tone="info">You don&apos;t have access to the inbox.</Alert>}
      {note && (
        <Alert tone={note.tone}>
          {note.text}
        </Alert>
      )}
      {canRead && (
        <>
          {list.isPending && <Spinner />}
          {list.isError && <Alert>{message(list.error)}</Alert>}
          {data && data.total === 0 && (
            <div className="rounded-panel border border-line bg-surface">
              <EmptyState icon={MailCheck} title="Everything was sent">
                When a reply can&apos;t be delivered, it will show up here.
              </EmptyState>
            </div>
          )}
          {data && data.total > 0 && (
            <TableCard
              label="Messages that were not sent"
              dimmed={list.isPlaceholderData}
              footer={
                <Pager data={data} onPage={(n) => setPage(n)} onSize={(n) => { setPageSize(n); setPage(1); }} />
              }
            >
                <Table minWidth={820}>
                  <Thead>
                    <Tr>
                      <Th className="w-40">When</Th>
                      <Th className="w-56">Customer</Th>
                      <Th>Message</Th>
                      <Th className="w-72">What to do</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {data.items.map((item) => (
                      <Tr key={item.id}>
                        <Td>
                          <p className="tabular text-ink">{d.bsDate(item.created_at)}</p>
                          <p className="tabular text-sm text-ink-muted">{clock(item.created_at)}</p>
                        </Td>
                        <Td>
                          <p className="font-medium text-ink">{item.customer_name}</p>
                          <ChannelTag channel={item.provider} />
                          {item.channel_name && <p className="text-xs text-ink-subtle">{item.channel_name}</p>}
                        </Td>
                        <Td>
                          <p className="break-words text-ink">{item.body ?? "(no text)"}</p>
                          <p className="mt-1 text-sm text-ink-muted">{item.reason}</p>
                        </Td>
                        <Td>
                          <Action
                            item={item}
                            canSend={canSend}
                            onSent={(name) => setNote({ tone: "success", text: `Sending again to ${name}.` })}
                            onError={(m) => setNote({ tone: "error", text: m })}
                          />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
            </TableCard>
          )}
        </>
      )}
    </PageFrame>
  );
}
