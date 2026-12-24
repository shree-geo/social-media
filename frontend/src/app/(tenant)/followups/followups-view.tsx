"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { TextArea } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { useToast } from "@/components/toast";
import { useDates } from "@/hooks/use-dates";
import { ApiError, api } from "@/lib/api";
import { KIND_HINT, KIND_LABEL, subjectHref, type Followup } from "@/lib/followups";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function Card({ item, canWrite, onDone }: { item: Followup; canWrite: boolean; onDone: (text: string) => void }) {
  const d = useDates();
  const qc = useQueryClient();
  const [text, setText] = useState(item.body);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["followups"] });
    void qc.invalidateQueries({ queryKey: ["followups-count"] });
  };
  const fail = (e: unknown) => {
    setError(message(e));
    refresh(); // someone else may have handled it
  };
  const send = useMutation({
    mutationFn: () => api("tenant", "POST", `/api/v1/followups/${item.id}/send`, { text: text.trim() === item.body ? null : text.trim() }),
    onSuccess: () => {
      onDone(`Sent to ${item.customer_name}.`);
      refresh();
    },
    onError: fail,
  });
  const dismiss = useMutation({
    mutationFn: () => api("tenant", "POST", `/api/v1/followups/${item.id}/dismiss`),
    onSuccess: refresh,
    onError: fail,
  });
  const snooze = useMutation({
    mutationFn: (days: number) => api("tenant", "POST", `/api/v1/followups/${item.id}/snooze`, { days }),
    onSuccess: refresh,
    onError: fail,
  });
  const busy = send.isPending || dismiss.isPending || snooze.isPending;
  const closed = item.reply_mode === "template";

  return (
    <Panel
      title={item.customer_name}
      description={KIND_HINT[item.kind]}
      actions={<Pill tone={item.kind === "lead_silent" ? "neutral" : "attention"}>{KIND_LABEL[item.kind]}</Pill>}
    >
      <p className="text-sm text-ink-muted">
        About{" "}
        <Link href={subjectHref(item)} className="text-primary hover:underline">
          {item.subject_number}
        </Link>
      </p>
      <TextArea
        label={item.language === "ne" ? "Message (Nepali)" : "Message (English)"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!canWrite || closed}
        rows={4}
      />
      {closed && (
        <Alert tone="info">
          The 24-hour reply window for this chat has closed, so only an approved WhatsApp template can be sent.{" "}
          <Link href={`/inbox/${item.conversation_id}`} className="font-medium underline">
            Open the chat
          </Link>
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {canWrite && !closed && (
          <Button icon={Send} loading={send.isPending} disabled={busy || !text.trim()} onClick={() => send.mutate()}>
            Send
          </Button>
        )}
        <Link href={`/inbox/${item.conversation_id}`} className="px-2 text-sm text-primary hover:underline">
          Open chat
        </Link>
        {canWrite && (
          <>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => snooze.mutate(1)}>
              Tomorrow
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => snooze.mutate(7)}>
              Next week
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => dismiss.mutate()}>
              Dismiss
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted">Drafted {d.dateTime(item.created_at)}. Nothing is sent until you press Send.</p>
    </Panel>
  );
}

/** Messages the system drafted for stalled leads, unpaid orders and late deliveries. A person sends them. */
export function FollowupsView() {
  const me = useMe();
  const toast = useToast();
  const canWrite = me.data?.permissions.includes("lead.write") ?? false;
  const list = useQuery({
    queryKey: ["followups"],
    queryFn: () => api<{ items: Followup[] }>("tenant", "GET", "/api/v1/followups"),
    refetchInterval: 60_000,
  });

  return (
    <PageFrame width="narrow">
      <PageHeader
        title="Follow-ups"
        description="Drafted for you when a lead goes quiet, a payment is late or a delivery is delayed. Read, edit and send."
      />
      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <Alert tone="error">{message(list.error)}</Alert>
      ) : list.data.items.length === 0 ? (
        <EmptyState icon={BellOff} title="Nothing to follow up">
          Customers are up to date. New drafts appear here when something needs a nudge.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {list.data.items.map((item) => (
            <Card key={item.id} item={item} canWrite={canWrite} onDone={(text) => toast({ title: text })} />
          ))}
        </div>
      )}
    </PageFrame>
  );
}
