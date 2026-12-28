"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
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
import { useDates } from "@/hooks/use-dates";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import type { WebhookEventItem, WebhookEventPage } from "@/lib/platform";

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("AdminForms");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

const PROVIDER: Record<string, string> = { whatsapp: "WhatsApp", messenger: "Messenger", instagram: "Instagram" };

function RetryCell({ item, onDone, onError }: { item: WebhookEventItem; onDone: () => void; onError: (m: string) => void }) {
  const t = useTranslations("AdminForms");
  const message = useMessage();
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
        {t("fi_again")}
      </Button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink">{t("fi_ask")}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={retry.isPending} onClick={() => retry.mutate()}>
          {t("fi_yes")}
        </Button>
        <Button size="sm" variant="ghost" disabled={retry.isPending} onClick={() => setAsking(false)}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}

export function DeliveriesView() {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const message = useMessage();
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
    <PageFrame as="div" width="full">
      <PageHeader
        title={t("fi_title")}
        description={t("fi_desc")}
      />
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      {list.isPending && <Spinner />}
      {list.isError && <Alert>{message(list.error)}</Alert>}
      {data && data.total === 0 && (
        <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          {t("fi_none")}
        </div>
      )}
      {data && data.total > 0 && (
        <TableCard
          label={t("fi_table")}
          dimmed={list.isPlaceholderData}
          footer={
            <Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />
          }
        >
            <Table minWidth={860}>
              <Thead>
                <Tr>
                  <Th>{t("fi_colReceived")}</Th>
                  <Th>{t("fi_colFrom")}</Th>
                  <Th>{t("fi_colBusiness")}</Th>
                  <Th>{t("fi_colWrong")}</Th>
                  <Th>{t("fi_colAction")}</Th>
                </Tr>
              </Thead>
              <Tbody>
                {data.items.map((item) => (
                  <Tr key={item.id}>
                    <Td numeric className="whitespace-nowrap text-sm text-ink-muted">{d.dateTime(item.received_at)}</Td>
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
                        <span className="text-ink-subtle">{t("fi_unknown")}</span>
                      )}
                    </Td>
                    <Td className="max-w-md text-sm">
                      <p className="break-words text-ink">{item.error_message ?? t("fi_noReason")}</p>
                      <p className="text-xs text-ink-subtle">{t("fi_tried", { count: item.retry_count })}</p>
                    </Td>
                    <Td>
                      <RetryCell
                        item={item}
                        onDone={() => setNote({ tone: "success", text: t("fi_done") })}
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
