"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ExternalLink, FileText, RefreshCw, SendHorizontal } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { ApiError, api } from "@/lib/api";
import { cx } from "@/lib/cx";
import type { MessageItem, TemplateItem, TemplateList } from "@/lib/inbox";

const WHATSAPP_MANAGER = "https://business.facebook.com/wa/manage/message-templates/";

const CATEGORY: Record<string, string> = { UTILITY: "Update", MARKETING: "Marketing", AUTHENTICATION: "Login code" };

/** "order_update" → "Order update" */
function title(name: string): string {
  const words = name.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

/** Template text with the agent's values in place; unfilled blanks stay marked. */
function Filled({ text, kind, values }: { text: string; kind: "header" | "body"; values: Record<string, string> }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    parts.push(text.slice(last, match.index));
    const value = values[`${kind}.${match[1]}`]?.trim();
    parts.push(
      value ? (
        <mark key={match.index} className="rounded bg-primary-soft px-0.5 text-primary">
          {value}
        </mark>
      ) : (
        <span key={match.index} className="rounded border border-dashed border-line-strong px-1 text-ink-subtle">
          {match[1]}
        </span>
      ),
    );
    last = (match.index ?? 0) + match[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

function Preview({ template, values }: { template: TemplateItem; values: Record<string, string> }) {
  return (
    <div className="rounded-bubble bg-surface px-3.5 py-2.5 text-sm text-ink ring-1 ring-line">
      {template.header && (
        <p className="mb-1 font-semibold">
          <Filled text={template.header} kind="header" values={values} />
        </p>
      )}
      <p className="break-words whitespace-pre-wrap">
        <Filled text={template.body} kind="body" values={values} />
      </p>
      {template.footer && <p className="mt-1 text-xs text-ink-subtle">{template.footer}</p>}
      {template.buttons.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-line pt-2">
          {template.buttons.map((b) => (
            <span key={b} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-primary">
              {b}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * WhatsApp after the 24-hour window: only templates Meta approved can go out.
 * The agent picks one, fills in its blanks and sends it; the customer's reply reopens the chat.
 */
export function TemplateComposer({
  conversationId,
  customerName,
  picker,
}: {
  conversationId: string;
  customerName: string;
  picker: ReactNode;
}) {
  const queryClient = useQueryClient();
  const keyRef = useRef<string>(crypto.randomUUID());
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["templates", conversationId],
    queryFn: () => api<TemplateList>("tenant", "GET", `/api/v1/conversations/${conversationId}/templates`),
    staleTime: 60_000,
  });
  const refresh = useMutation({
    mutationFn: () => api<TemplateList>("tenant", "GET", `/api/v1/conversations/${conversationId}/templates?refresh=true`),
    onSuccess: (data) => queryClient.setQueryData(["templates", conversationId], data),
  });

  const items = list.data?.items ?? [];
  const sendable = items.filter((t) => t.sendable);
  const blocked = items.filter((t) => !t.sendable);
  const chosen = sendable.find((t) => t.id === chosenId) ?? null;

  const send = useMutation({
    mutationFn: (template: TemplateItem) =>
      api<MessageItem>(
        "tenant",
        "POST",
        `/api/v1/conversations/${conversationId}/template-messages`,
        { template_id: template.id, values },
        { "Idempotency-Key": keyRef.current },
      ),
    onSuccess: () => {
      setChosenId(null);
      setValues({});
      setError(null);
      keyRef.current = crypto.randomUUID();
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      queryClient.invalidateQueries({ queryKey: ["conversation"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Couldn't send. Check your connection and try again."),
  });

  const pick = (id: string | null) => {
    setChosenId(id);
    setValues({});
    setError(null);
    keyRef.current = crypto.randomUUID(); // a different template is a different message
  };
  const missing = chosen ? chosen.variables.some((v) => !values[v.key]?.trim()) : true;
  const syncError = list.data?.sync_error ?? (refresh.error instanceof ApiError ? refresh.error.message : null);

  return (
    <div className="border-t border-line bg-surface px-3 pt-2 pb-3 sm:px-4">
      {picker}
      <div className="mb-2 rounded-control bg-attention-soft px-3 py-2 text-sm text-attention-ink">
        <strong className="font-semibold">More than 24 hours since {customerName} last wrote.</strong> WhatsApp only lets you send a
        template Meta has approved. When they reply, you can chat normally again.
      </div>

      {list.isPending ? (
        <Spinner label="Loading templates" />
      ) : list.isError ? (
        <p role="alert" className="flex items-center gap-1.5 py-2 text-sm text-danger">
          <AlertCircle className="size-4" aria-hidden />
          {list.error instanceof ApiError ? list.error.message : "Couldn't load templates."}
        </p>
      ) : (
        <>
          {syncError && (
            <p className="mb-2 flex items-center gap-1.5 text-xs text-ink-muted">
              <AlertCircle className="size-3.5" aria-hidden />
              {syncError}
            </p>
          )}
          {sendable.length === 0 ? (
            <div className="py-2 text-sm text-ink-muted">
              <p>
                <strong className="font-semibold text-ink">No approved templates yet.</strong> Write one in WhatsApp Manager, for example
                &ldquo;Namaste {"{{1}}"}, your order is ready.&rdquo; Meta usually reviews it within a day.
              </p>
            </div>
          ) : !chosen ? (
            <ul className="-mx-1 flex max-h-56 flex-col gap-1 overflow-y-auto px-1" aria-label="Approved templates">
              {sendable.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => pick(t.id)}
                    className="w-full rounded-control border border-line px-3 py-2 text-left transition-colors hover:border-primary hover:bg-primary-soft/40"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="size-4 shrink-0 text-primary" aria-hidden />
                      <span className="font-medium text-ink">{title(t.name)}</span>
                      <span className="text-xs text-ink-subtle">{t.language}</span>
                      {t.category && <Pill tone={t.category === "MARKETING" ? "attention" : "neutral"}>{CATEGORY[t.category] ?? t.category}</Pill>}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-sm text-ink-muted">{t.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!missing && !send.isPending) send.mutate(chosen);
              }}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{title(chosen.name)}</p>
                <Button type="button" variant="ghost" size="sm" onClick={() => pick(null)}>
                  Pick another
                </Button>
              </div>
              <Preview template={chosen} values={values} />
              {chosen.variables.length > 0 && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {chosen.variables.map((v) => (
                    <label key={v.key} className="block text-sm">
                      <span className="mb-0.5 block text-xs font-medium text-ink-muted">
                        {v.component === "header" ? "Title" : "Blank"} {v.name}
                      </span>
                      <input
                        value={values[v.key] ?? ""}
                        onChange={(e) => setValues((cur) => ({ ...cur, [v.key]: e.target.value }))}
                        placeholder={v.example ? `e.g. ${v.example}` : undefined}
                        maxLength={v.component === "header" ? 60 : 1024}
                        className="w-full rounded-control border border-line-strong bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-subtle focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              )}
              {error && (
                <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-danger">
                  <AlertCircle className="size-4" aria-hidden />
                  {error}
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="text-xs text-ink-subtle">
                  {chosen.category === "MARKETING"
                    ? "Meta charges for each marketing template, and may hold it back if this person gets many."
                    : "Meta may charge for template messages."}
                </p>
                <Button type="submit" icon={SendHorizontal} loading={send.isPending} disabled={missing}>
                  Send template
                </Button>
              </div>
            </form>
          )}

          {!chosen && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span className="flex items-center gap-3">
                <a href={WHATSAPP_MANAGER} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  Manage templates in WhatsApp Manager
                  <ExternalLink className="size-3" aria-hidden />
                </a>
                <button
                  type="button"
                  onClick={() => refresh.mutate()}
                  disabled={refresh.isPending}
                  className="inline-flex items-center gap-1 font-medium hover:text-ink disabled:opacity-50"
                >
                  <RefreshCw className={cx("size-3", refresh.isPending && "animate-spin")} aria-hidden />
                  Refresh
                </button>
              </span>
              {blocked.length > 0 && (
                <details className="w-full">
                  <summary className="cursor-pointer">
                    {blocked.length} template{blocked.length === 1 ? "" : "s"} can&apos;t be sent from here
                  </summary>
                  <ul className="mt-1 space-y-0.5 pl-4">
                    {blocked.map((t) => (
                      <li key={t.id}>
                        <span className="font-medium text-ink">{title(t.name)}</span> ({t.language}): {t.unsupported_reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
