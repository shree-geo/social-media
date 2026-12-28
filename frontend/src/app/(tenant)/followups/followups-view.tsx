"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellOff, Send } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { subjectHref, type Followup } from "@/lib/followups";

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("Followups");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

function Card({ item, canWrite, onDone }: { item: Followup; canWrite: boolean; onDone: (text: string) => void }) {
  const t = useTranslations("Followups");
  const message = useMessage();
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
      onDone(t("sentTo", { name: item.customer_name }));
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
      description={t(`hint_${item.kind}`)}
      actions={<Pill tone={item.kind === "lead_silent" ? "neutral" : "attention"}>{t(`kind_${item.kind}`)}</Pill>}
    >
      <p className="text-sm text-ink-muted">
        {t("about")}{" "}
        <Link href={subjectHref(item)} className="text-primary hover:underline">
          {item.subject_number}
        </Link>
      </p>
      <TextArea
        label={item.language === "ne" ? t("messageNe") : t("messageEn")}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!canWrite || closed}
        rows={4}
      />
      {closed && (
        <Alert tone="info">
          {t("closedBody")}{" "}
          <Link href={`/inbox/${item.conversation_id}`} className="font-medium underline">
            {t("openTheChat")}
          </Link>
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {canWrite && !closed && (
          <Button icon={Send} loading={send.isPending} disabled={busy || !text.trim()} onClick={() => send.mutate()}>
            {t("send")}
          </Button>
        )}
        <Link href={`/inbox/${item.conversation_id}`} className="px-2 text-sm text-primary hover:underline">
          {t("openChat")}
        </Link>
        {canWrite && (
          <>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => snooze.mutate(1)}>
              {t("tomorrow")}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => snooze.mutate(7)}>
              {t("nextWeek")}
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => dismiss.mutate()}>
              {t("dismiss")}
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted">{t("drafted", { when: d.dateTime(item.created_at) })}</p>
    </Panel>
  );
}

/** Messages the system drafted for stalled leads, unpaid orders and late deliveries. A person sends them. */
export function FollowupsView() {
  const t = useTranslations("Followups");
  const message = useMessage();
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
        title={t("title")}
        description={t("description")}
      />
      {list.isPending ? (
        <Spinner />
      ) : list.isError ? (
        <Alert tone="error">{message(list.error)}</Alert>
      ) : list.data.items.length === 0 ? (
        <EmptyState icon={BellOff} title={t("emptyTitle")}>
          {t("emptyBody")}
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
