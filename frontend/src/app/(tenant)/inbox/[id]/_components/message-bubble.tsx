"use client";

import { AlertCircle, Check, CheckCheck, Clock, Paperclip, Target } from "lucide-react";
import { useTranslations } from "next-intl";

import { CHANNEL_DOT } from "@/lib/channel-meta";
import { cx } from "@/lib/cx";
import { clockTime, type MessageItem } from "@/lib/inbox";

export function DeliveryStatus({ status }: { status: string }) {
  const t = useTranslations("Inbox");
  const map: Record<string, { icon: typeof Check; label: string; className?: string }> = {
    queued: { icon: Clock, label: t("statusSending") },
    sending: { icon: Clock, label: t("statusSending") },
    sent: { icon: Check, label: t("statusSent") },
    delivered: { icon: CheckCheck, label: t("statusDelivered") },
    read: { icon: CheckCheck, label: t("statusRead"), className: "text-attention" },
    failed: { icon: AlertCircle, label: t("statusFailed") },
  };
  const entry = map[status] ?? map.sent;
  const Icon = entry.icon;
  return (
    <span className={cx("inline-flex items-center", entry.className)} title={entry.label}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{entry.label}</span>
    </span>
  );
}

export function Bubble({
  message,
  groupedWithPrevious,
  channel,
  onMakeLead,
}: {
  message: MessageItem;
  groupedWithPrevious: boolean;
  /** Which channel it came on; only given when the thread shows several channels. */
  channel?: { label: string; provider: string };
  onMakeLead?: (text: string) => void;
}) {
  const t = useTranslations("Inbox");
  const mine = message.direction === "outbound";
  const failed = message.status === "failed";
  return (
    <li className={cx("group flex", mine ? "justify-end" : "justify-start", groupedWithPrevious ? "mt-1" : "mt-3")}>
      <div className="max-w-[85%] sm:max-w-[68%]">
        <div
          className={cx(
            "rounded-bubble px-3.5 py-2",
            mine
              ? cx("bg-primary text-on-primary", !groupedWithPrevious && "rounded-tr-md", failed && "opacity-75")
              : cx("bg-surface text-ink ring-1 ring-line", !groupedWithPrevious && "rounded-tl-md"),
          )}
        >
          {message.body ? (
            <p className="text-base break-words whitespace-pre-wrap">{message.body}</p>
          ) : (
            <p className="italic opacity-80">{t("sentA", { type: message.message_type })}</p>
          )}
          {message.buttons && message.buttons.length > 0 && (
            <div className={cx("mt-2 flex flex-wrap gap-1.5 border-t pt-2", mine ? "border-on-primary/25" : "border-line")}>
              {message.buttons.map((b) => (
                <span key={b} className={cx("rounded-full border px-2.5 py-0.5 text-xs font-medium", mine ? "border-on-primary/40" : "border-line")}>
                  {b}
                </span>
              ))}
            </div>
          )}
          {message.attachments.map((a) => (
            <p key={a.id} className="mt-1 flex items-center gap-1.5 text-sm opacity-90">
              <Paperclip className="size-4" aria-hidden />
              {a.filename ?? a.mime_type ?? t("attachment")}
              {a.caption && <span className="opacity-80">{a.caption}</span>}
            </p>
          ))}
          <p
            className={cx(
              "tabular mt-0.5 flex items-center justify-end gap-1 text-xs",
              mine ? "text-on-primary/75" : "text-ink-subtle",
            )}
          >
            {channel && (
              <span className="inline-flex items-center gap-1">
                <span className={cx("size-1.5 rounded-full", mine ? "bg-on-primary/75" : (CHANNEL_DOT[channel.provider] ?? "bg-ink-subtle"))} aria-hidden />
                {channel.label}
              </span>
            )}
            {message.sender_type === "external_app" && <span>{t("fromPhoneApp")}</span>}
            {message.message_type === "template" && <span title={message.template_name ?? undefined}>{t("template")}</span>}
            <time dateTime={message.timestamp}>{clockTime(message.timestamp)}</time>
            {mine && <DeliveryStatus status={message.status} />}
          </p>
        </div>
        {onMakeLead && !mine && message.body && (
          <button
            type="button"
            onClick={() => onMakeLead(message.body ?? "")}
            className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 hover:bg-primary-soft focus-visible:opacity-100 [@media(hover:none)]:hidden"
          >
            <Target className="size-3.5" aria-hidden />
            {t("addToLead")}
          </button>
        )}
        {failed && (
          <p className="mt-1 flex items-start justify-end gap-1 text-right text-xs text-danger">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {message.error_message ? t("notSentWhy", { why: message.error_message }) : t("notSent")}
          </p>
        )}
      </div>
    </li>
  );
}
