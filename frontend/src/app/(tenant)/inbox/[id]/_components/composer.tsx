"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, Lock, MapPin, Package, Phone, SendHorizontal, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState } from "react";

import { IconButton } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { ProductPicker } from "@/components/pickers";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api, ApiError } from "@/lib/api";
import { maxTextBytes } from "@/lib/channel-meta";
import { type ConversationItem, type MessageItem } from "@/lib/inbox";
import { defaultTarget, productText, windowHours } from "@/lib/inbox-thread";
import { formatCount } from "@/lib/sales";

import { QuickChip } from "./quick-chip";
import { ReplyVia } from "./reply-via";
import { TemplateComposer } from "./template-composer";

export function Composer({ conversation, orderHref }: { conversation: ConversationItem; orderHref: string | null }) {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const { windowRemaining, lastWrote } = useTimeText();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  // One key per message the agent is trying to send, reused if they retry after a network error.
  const keyRef = useRef<string>(crypto.randomUUID());
  const threads = conversation.channels;
  const [picked, setPicked] = useState<string | null>(null);
  const target = threads.find((th) => th.id === picked) ?? defaultTarget(conversation);
  const remaining = target ? windowRemaining(target.reply_until) : null;
  const [picking, setPicking] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const insert = (snippet: string) => {
    setText((t) => (t.trim() ? `${t.trimEnd()}\n${snippet}` : snippet));
    requestAnimationFrame(() => box.current?.focus());
  };

  const send = useMutation({
    mutationFn: (body: string) =>
      api<MessageItem>(
        "tenant",
        "POST",
        `/api/v1/conversations/${target?.id ?? conversation.id}/messages`,
        { text: body },
        { "Idempotency-Key": keyRef.current },
      ),
    onSuccess: () => {
      setText("");
      setError(null);
      keyRef.current = crypto.randomUUID();
      queryClient.invalidateQueries({ queryKey: ["messages", target?.id ?? conversation.id] });
      queryClient.invalidateQueries({ queryKey: ["timeline"] });
      queryClient.invalidateQueries({ queryKey: ["conversation"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : t("couldntSend")),
  });

  const picker =
    target && threads.length > 1 ? (
      <ReplyVia
        threads={threads}
        target={target}
        onPick={(tid) => {
          setPicked(tid);
          setError(null);
          keyRef.current = crypto.randomUUID(); // a different chat is a different message
        }}
      />
    ) : null;

  if (target && target.channel_connected && target.reply_mode === "template") {
    return <TemplateComposer conversationId={target.id} customerName={conversation.customer.display_name.split(" ")[0]} picker={picker} />;
  }

  if (!target || !target.channel_connected || target.reply_mode === "closed" || !remaining) {
    const channel = target ? labels.channel(target.provider) : t("channelDisconnected");
    return (
      <div className="border-t border-line bg-attention-soft px-4 pt-2 pb-3 text-sm text-attention-ink">
        {picker}
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {target && !target.channel_connected ? (
            <p>
              <strong className="font-semibold">{t("disconnectedBold", { channel })}</strong> {t("disconnectedRest")}
            </p>
          ) : (
            <p>
              <strong className="font-semibold">{t("windowClosedBold")}</strong>{" "}
              {t("windowClosedRest", {
                name: conversation.customer.display_name.split(" ")[0],
                channel,
                ago: lastWrote(target?.last_inbound_at ?? null),
                hours: target ? windowHours(target) : 24,
              })}
            </p>
          )}
        </div>
      </div>
    );
  }

  const byteLimit = maxTextBytes(target.provider);
  const bytes = byteLimit ? new TextEncoder().encode(text.trim()).length : 0;
  const tooLong = byteLimit !== null && bytes > byteLimit;
  const submit = () => {
    if (text.trim() && !tooLong && !send.isPending) send.mutate(text.trim());
  };

  return (
    <form
      className="border-t border-line bg-surface px-3 pt-2 pb-3 sm:px-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {picker}
      {error && (
        <p role="alert" className="mb-2 flex items-center gap-1.5 text-sm text-danger">
          <AlertCircle className="size-4" aria-hidden />
          {error}
        </p>
      )}
      <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5" aria-label={t("quickReplies")}>
        <QuickChip icon={Package} onClick={() => setPicking(true)}>
          {t("sendProduct")}
        </QuickChip>
        <QuickChip icon={MapPin} onClick={() => insert(t("quickAddress"))}>
          {t("askAddress")}
        </QuickChip>
        {!conversation.customer.phone_e164 && (
          <QuickChip icon={Phone} onClick={() => insert(t("quickPhone"))}>
            {t("askPhone")}
          </QuickChip>
        )}
        {orderHref && (
          <Link
            href={orderHref}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium whitespace-nowrap text-primary hover:bg-primary hover:text-on-primary"
          >
            <ShoppingBag className="size-3.5" aria-hidden />
            {t("createOrder")}
          </Link>
        )}
        <QuickChip icon={Check} onClick={() => insert(t("quickThanks"))}>
          {t("orderConfirmed")}
        </QuickChip>
      </div>
      <div className="flex items-end gap-2">
        <label htmlFor="reply" className="sr-only">
          {t("writeReply")}
        </label>
        <textarea
          ref={box}
          id="reply"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={t("writeReply")}
          maxLength={4096}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-bubble border border-line-strong bg-paper px-4 py-2.5 text-base text-ink placeholder:text-ink-subtle focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
        />
        <IconButton type="submit" icon={SendHorizontal} label={t("send")} variant="primary" size="touch" className="rounded-full" disabled={send.isPending || !text.trim() || tooLong} />
      </div>
      {tooLong && (
        <p role="alert" className="mt-1.5 px-1 text-xs font-medium text-danger">
          {t("tooLong", { channel: labels.channel(target.provider), bytes: formatCount(bytes), limit: formatCount(byteLimit ?? 0) })}
        </p>
      )}
      {target.reply_mode === "human_agent" ? (
        <p className="mt-1.5 px-1 text-xs text-attention-ink">
          <strong className="font-semibold">{t("humanAgentBold")}</strong>{" "}
          {t("humanAgentRest", { channel: labels.channel(target.provider), remaining })}
        </p>
      ) : (
        <p className="mt-1.5 px-1 text-xs text-ink-subtle">
          {t("canReply", { channel: labels.channel(target.provider), remaining })}
          <span className="hidden sm:inline"> {t("enterSends")}</span>
        </p>
      )}
      {picking && (
        <Modal title={t("sendAProduct")} onClose={() => setPicking(false)}>
          <p className="mb-3 text-sm text-ink-muted">{t("sendProductHelp")}</p>
          <ProductPicker
            onPick={(p, v) => {
              insert(productText(p, v, t("productOutOfStock")));
              setPicking(false);
            }}
          />
        </Modal>
      )}
    </form>
  );
}
