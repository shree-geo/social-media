"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Pager } from "@/components/pager";
import { Alert, Button, PageHeader, Pill, Spinner, cx } from "@/components/ui";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { dateTime } from "@/lib/dates";
import { EMAIL_KIND_LABEL, type EmailItem, type EmailPage } from "@/lib/platform";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

const TABS = [
  { key: "problems", label: "Needs attention" },
  { key: "queued", label: "Waiting" },
  { key: "sent", label: "Sent" },
  { key: "all", label: "All" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const STATUS: Record<EmailItem["status"], { label: string; tone: "success" | "danger" | "attention" | "neutral" }> = {
  sent: { label: "Sent", tone: "success" },
  queued: { label: "Waiting", tone: "neutral" },
  sending: { label: "Sending", tone: "neutral" },
  failed: { label: "Will retry", tone: "attention" },
  dead: { label: "Gave up", tone: "danger" },
};

function SendAgain({ item, onDone }: { item: EmailItem; onDone: (tone: "success" | "error", text: string) => void }) {
  const qc = useQueryClient();
  const retry = useMutation({
    mutationFn: () => api("platform", "POST", `/api/v1/platform/emails/${item.id}/retry`),
    onSuccess: () => onDone("success", `Sending the email to ${item.to_email} again.`),
    onError: (e) => onDone("error", message(e)),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["platform-emails"] }),
  });
  return (
    <Button size="sm" variant="secondary" loading={retry.isPending} onClick={() => retry.mutate()}>
      Send again
    </Button>
  );
}

export function EmailsView() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("problems");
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
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Emails"
        description="Set-password links, password resets, renewal reminders and security notices we send. If one can't be delivered, it shows here."
      />
      {data && !data.configured && (
        <Alert tone="warning" title="Email isn't set up on this server">
          Nothing can be sent until SMTP_HOST and EMAIL_FROM are set. Emails wait here and go out once it is.
        </Alert>
      )}
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      <div role="tablist" aria-label="Which emails" className="mb-4 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setPage(1);
              setNote(null);
            }}
            className={cx(
              "rounded-control px-3 py-2 text-sm font-medium",
              tab === t.key ? "bg-primary-soft text-primary" : "text-ink-muted hover:bg-sunken hover:text-ink",
            )}
          >
            {t.label}
            {t.key === "problems" && data && data.problem_total > 0 && (
              <span className="ml-2 rounded-full bg-attention px-2 py-0.5 text-xs text-on-attention">{data.problem_total}</span>
            )}
          </button>
        ))}
      </div>
      {list.isLoading && <Spinner />}
      {list.isError && <Alert>{message(list.error)}</Alert>}
      {data && data.total === 0 && (
        <div className="flex items-center gap-2 rounded-panel border border-line bg-surface px-4 py-6 text-ink-muted">
          <CheckCircle2 className="size-5 text-success" aria-hidden />
          {tab === "problems" ? "Every email was delivered." : "No emails here."}
        </div>
      )}
      {data && data.total > 0 && (
        <div className="overflow-hidden rounded-panel border border-line bg-surface">
          <div className={cx("overflow-x-auto transition-opacity", list.isPlaceholderData && "opacity-60")}>
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-line bg-sunken/60 text-sm text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">When</th>
                  <th scope="col" className="px-4 py-3 font-medium">Email</th>
                  <th scope="col" className="px-4 py-3 font-medium">To</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className="border-b border-line align-top last:border-b-0">
                    <td className="tabular whitespace-nowrap px-4 py-3 text-sm text-ink-muted">{dateTime(item.sent_at ?? item.created_at)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-ink">{EMAIL_KIND_LABEL[item.kind] ?? item.kind}</td>
                    <td className="px-4 py-3 text-sm">
                      <p className="break-all text-ink">{item.to_email}</p>
                      {item.business_name && <p className="text-xs text-ink-subtle">{item.business_name}</p>}
                    </td>
                    <td className="max-w-sm px-4 py-3 text-sm">
                      <Pill tone={STATUS[item.status].tone}>{STATUS[item.status].label}</Pill>
                      {item.last_error && item.status !== "sent" && <p className="mt-1 break-words text-xs text-ink-subtle">{item.last_error}</p>}
                      {item.attempts > 0 && item.status !== "sent" && <p className="text-xs text-ink-subtle">Tried {item.attempts} {item.attempts === 1 ? "time" : "times"}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {(item.status === "failed" || item.status === "dead") && (
                        <SendAgain item={item} onDone={(tone, text) => setNote({ tone, text })} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager data={data} onPage={setPage} onSize={(n) => { setPageSize(n); setPage(1); }} />
        </div>
      )}
      <p className="mt-4 text-sm text-ink-muted">
        Support phone and email shown in these emails are set in <Link href="/admin/settings" className="text-primary hover:underline">Settings</Link>.
      </p>
    </div>
  );
}
