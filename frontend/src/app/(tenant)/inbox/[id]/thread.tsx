"use client";

import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Target, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";

import { Avatar, ChannelTag } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { LeadSheet } from "@/components/lead-sheet";
import { EmptyState } from "@/components/molecules/empty-state";
import { LoadMore } from "@/components/molecules/load-more";
import { useMe } from "@/components/tenant-shell";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { type ConversationItem, type MessageItem, type MessagePage } from "@/lib/inbox";
import { threadLabel } from "@/lib/inbox-thread";

import { Composer } from "./_components/composer";
import { CustomerPanel } from "./_components/customer-panel";
import { LeadStrip } from "./_components/lead-strip";
import { Bubble } from "./_components/message-bubble";
import { SortControl } from "./_components/sort-control";

export function Thread() {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const { dayLabel } = useTimeText();
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const me = useMe();
  const canReply = me.data?.permissions.includes("conversation.write") ?? false;
  const canOrder = me.data?.permissions.includes("order.write") ?? false;
  const canLead = me.data?.permissions.includes("lead.write") ?? false;
  const canReadLeads = me.data?.permissions.includes("lead.read") ?? false;
  // With the business rule on, a chat order is always converted from its lead.
  const directOrders = !(me.data?.orders_need_lead ?? true);
  const [leadSheet, setLeadSheet] = useState<{ note?: string } | null>(null);

  const conversation = useQuery({
    queryKey: ["conversation", id],
    queryFn: () => api<ConversationItem>("tenant", "GET", `/api/v1/conversations/${id}`),
  });
  const threads = conversation.data?.channels ?? [];
  // A customer who writes on several channels gets one thread: their messages from all of them.
  const multi = threads.length > 1;
  const messages = useInfiniteQuery({
    queryKey: [multi ? "timeline" : "messages", id],
    queryFn: ({ pageParam }) =>
      api<MessagePage>(
        "tenant",
        "GET",
        `/api/v1/conversations/${id}/${multi ? "timeline" : "messages"}?limit=50${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!conversation.data,
  });

  const unread = multi ? threads.reduce((sum, th) => sum + th.unread_count, 0) : (conversation.data?.unread_count ?? 0);
  useEffect(() => {
    if (unread > 0) {
      api("tenant", "POST", `/api/v1/conversations/${id}/read${multi ? "?all_channels=true" : ""}`)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
          void queryClient.invalidateQueries({ queryKey: ["conversation", id] });
        })
        .catch(() => undefined);
    }
  }, [id, unread, multi, queryClient]);

  const bottom = useRef<HTMLDivElement>(null);
  const newestId = messages.data?.pages[0]?.items[0]?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [newestId]);

  if (conversation.error) {
    return (
      <section className="flex flex-1 items-center justify-center">
        <EmptyState icon={AlertCircle} title={t("chatUnavailable")}>
          {t("chatUnavailableBody")}
        </EmptyState>
      </section>
    );
  }
  if (!conversation.data) return <section className="flex-1"><Spinner /></section>;

  const c = conversation.data;
  // API returns newest first; show oldest at the top.
  const ordered = (messages.data?.pages.flatMap((p) => p.items) ?? []).slice().reverse();
  const channelOf = (m: MessageItem) => {
    const th = multi ? threads.find((x) => x.id === m.conversation_id) : undefined;
    return th ? { label: threadLabel(th, threads, labels.channel), provider: th.provider } : undefined;
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-paper" aria-label={t("chatWith", { name: c.customer.display_name })}>
        <header className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2.5 sm:px-4">
          <Link href="/inbox" className="grid size-10 place-items-center rounded-control text-ink-muted md:hidden" aria-label={t("backToInbox")}>
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <Link href={`/customers/${c.customer.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-control" title={t("customerProfile")}>
            <Avatar name={c.customer.display_name} channel={c.provider} />
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold text-ink">{c.customer.display_name}</span>
              <span className="flex flex-wrap gap-x-3">
                {multi ? (
                  [...new Set(threads.map((th) => th.provider))].map((p) => <ChannelTag key={p} channel={p} />)
                ) : (
                  <ChannelTag channel={c.provider} />
                )}
              </span>
            </span>
          </Link>
          {canLead && (!c.open_lead || canReadLeads) && <SortControl conversation={c} />}
          {canLead && !c.open_lead && c.classification === "lead" && (
            <Button size="sm" icon={Target} onClick={() => setLeadSheet({})}>
              <span className="hidden sm:inline">{t("createLead")}</span>
              <span className="sr-only sm:hidden">{t("createLead")}</span>
            </Button>
          )}
          <Link
            href={`/customers/${c.customer.id}`}
            className="hidden items-center gap-1.5 rounded-control border border-line px-3 py-2 text-sm text-ink-muted hover:border-line-strong hover:text-ink lg:inline-flex xl:hidden"
          >
            <UserRound className="size-4" aria-hidden />
            {t("profile")}
          </Link>
        </header>
        {c.open_lead && canReadLeads && <LeadStrip leadId={c.open_lead.id} canWrite={canLead} canOrder={canOrder} />}

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6">
          {messages.hasNextPage && (
            <LoadMore className="mb-2" onClick={() => messages.fetchNextPage()}>{t("showEarlier")}</LoadMore>
          )}
          <ol className="mx-auto max-w-3xl">
            {ordered.map((m, i) => {
              const previous = ordered[i - 1];
              const newDay = !previous || dayLabel(previous.timestamp) !== dayLabel(m.timestamp);
              const grouped =
                !newDay &&
                previous?.direction === m.direction &&
                previous?.conversation_id === m.conversation_id &&
                new Date(m.timestamp).getTime() - new Date(previous.timestamp).getTime() < 5 * 60_000;
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <li className="my-4 flex justify-center" role="separator">
                      <span className="rounded-full bg-sunken px-3 py-0.5 text-xs font-medium text-ink-muted">{dayLabel(m.timestamp)}</span>
                    </li>
                  )}
                  <Bubble
                    message={m}
                    groupedWithPrevious={grouped}
                    channel={channelOf(m)}
                    onMakeLead={canLead && !c.open_lead ? (text) => setLeadSheet({ note: text }) : undefined}
                  />
                </Fragment>
              );
            })}
          </ol>
          <div ref={bottom} />
        </div>

        {canReply && (
          <Composer
            key={c.id}
            conversation={c}
            orderHref={
              !canOrder ? null : c.open_lead ? `/orders/new?lead=${c.open_lead.id}` : directOrders ? `/orders/new?conversation=${c.id}` : null
            }
          />
        )}
        {leadSheet && (
          <LeadSheet
            conversationId={c.id}
            customer={c.customer}
            chatAssigneeId={c.assigned_to_user_id}
            initialNote={leadSheet.note}
            onClose={() => setLeadSheet(null)}
            onCreated={() => {
              void queryClient.invalidateQueries({ queryKey: ["conversation", c.id] });
              void queryClient.invalidateQueries({ queryKey: ["conversations"] });
              void queryClient.invalidateQueries({ queryKey: ["leads"] });
            }}
          />
        )}
      </section>
      <CustomerPanel customerId={c.customer.id} openLeadId={canReadLeads ? (c.open_lead?.id ?? null) : null} canOrder={canOrder} />
    </div>
  );
}

