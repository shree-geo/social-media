"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Tab, TabList, TabPanel, Tabs } from "@/components/molecules/tabs";
import { Pager } from "@/components/pager";
import { Table, TableCard, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import type { EmailItem, EmailPage } from "@/lib/platform";

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("AdminForms");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

const TABS = ["problems", "queued", "sent", "all"] as const;
type EmailTab = (typeof TABS)[number];

const STATUS_TONE: Record<EmailItem["status"], "success" | "danger" | "attention" | "neutral"> = {
  sent: "success",
  queued: "neutral",
  sending: "neutral",
  failed: "attention",
  dead: "danger",
};

function SendAgain({ item, onDone }: { item: EmailItem; onDone: (tone: "success" | "error", text: string) => void }) {
  const t = useTranslations("AdminForms");
  const message = useMessage();
  const qc = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api("platform", "POST", `/api/v1/platform/emails/${item.id}/retry`),
    onSuccess: () => onDone("success", t("em_sending", { email: item.to_email })),
    onError: (e) => onDone("error", message(e)),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["platform-emails"] }),
  });
  return (
    <Button size="sm" variant="secondary" loading={retry.isPending} onClick={() => retry.mutate()}>
      {t("em_sendAgain")}
    </Button>
  );
}

export function EmailsView() {
  const t = useTranslations("AdminForms");
  const labels = useLabels();
  const d = useDates();
  const message = useMessage();
  const router = useRouter();
  const [tab, setTab] = useState<EmailTab>("problems");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [note, setNote] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  const isSupport = me.data?.role === "PLATFORM_SUPPORT";
  const list = useQuery({
    queryKey: ["platform-emails", tab, page, pageSize],
    enabled: me.data !== undefined && !isSupport,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    queryFn: () => api<EmailPage>("platform", "GET", `/api/v1/platform/emails?status=${tab}&page=${page}&page_size=${pageSize}`),
  });
  useEffect(() => {
    if (isSupport) router.replace("/admin/tenants");
  }, [isSupport, router]);

  const data = list.data;
  if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(Math.ceil(data.total / data.page_size));

  return (
    <PageFrame as="div" width="full">
      <PageHeader
        title={t("em_title")}
        description={t("em_desc")}
      />
      {data && !data.configured && (
        <Alert tone="warning" title={t("em_notSetUp")}>
          {t("em_notSetUpBody")}
        </Alert>
      )}
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as EmailTab);
          setPage(1);
          setNote(null);
        }}
      >
        <TabList label={t("em_which")} variant="plain" className="mb-4">
          {TABS.map((key) => (
            <Tab key={key} value={key}>
              {t(`tab_${key}`)}
              {key === "problems" && data && data.problem_total > 0 && (
                <span className="rounded-full bg-attention px-2 py-0.5 text-xs text-on-attention">{data.problem_total}</span>
              )}
            </Tab>
          ))}
        </TabList>
        <TabPanel value={tab}>
          {list.isPending && <Spinner />}
          {list.isError && <Alert>{message(list.error)}</Alert>}
          {data && data.total === 0 && (
            <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
              <CheckCircle2 className="size-5 text-success" aria-hidden />
              {tab === "problems" ? t("em_allDelivered") : t("em_none")}
            </div>
          )}
          {data && data.total > 0 && (
            <TableCard
              label={t("em_title")}
              dimmed={list.isPlaceholderData}
              footer={
                <Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />
              }
            >
                <Table minWidth={820}>
                  <Thead>
                    <Tr>
                      <Th>{t("em_colWhen")}</Th>
                      <Th>{t("em_colEmail")}</Th>
                      <Th>{t("em_colTo")}</Th>
                      <Th>{t("em_colStatus")}</Th>
                      <Th>{t("em_colAction")}</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {data.items.map((item) => (
                      <Tr key={item.id}>
                        <Td numeric className="whitespace-nowrap text-sm text-ink-muted">{d.dateTime(item.sent_at ?? item.created_at)}</Td>
                        <Td className="text-sm font-medium text-ink">{labels.emailKind(item.kind)}</Td>
                        <Td className="text-sm">
                          <p className="break-all text-ink">{item.to_email}</p>
                          {item.business_name && <p className="text-xs text-ink-subtle">{item.business_name}</p>}
                        </Td>
                        <Td className="max-w-sm text-sm">
                          <Pill tone={STATUS_TONE[item.status]}>{t(`es_${item.status}`)}</Pill>
                          {item.last_error && item.status !== "sent" && <p className="mt-1 break-words text-xs text-ink-subtle">{item.last_error}</p>}
                          {item.attempts > 0 && item.status !== "sent" && <p className="text-xs text-ink-subtle">{t("em_tried", { count: item.attempts })}</p>}
                        </Td>
                        <Td>
                          {(item.status === "failed" || item.status === "dead") && (
                            <SendAgain item={item} onDone={(tone, text) => setNote({ tone, text })} />
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
            </TableCard>
          )}
        </TabPanel>
      </Tabs>
      <p className="mt-4 text-sm text-ink-muted">
        {t.rich("em_supportNote", { link: (c) => <Link href="/admin/settings" className="text-primary hover:underline">{c}</Link> })}
      </p>
    </PageFrame>
  );
}
