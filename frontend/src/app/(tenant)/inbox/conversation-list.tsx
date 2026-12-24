"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Chip } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { EmptyState } from "@/components/molecules/empty-state";
import { LoadMore } from "@/components/molecules/load-more";
import { Tab, TabList, TabPanel, Tabs } from "@/components/molecules/tabs";
import { useLabels } from "@/hooks/use-labels";
import { useTimeText } from "@/hooks/use-time-text";
import { api } from "@/lib/api";
import { CHANNEL_DOT, CHAT_CHANNELS } from "@/lib/channel-meta";
import { cx } from "@/lib/cx";
import { useInboxEvents, type ConversationPage } from "@/lib/inbox";
import { STAGE_TONE } from "@/lib/leads";

const VIEWS = ["all", "unread", "mine"] as const;
const VIEW_LABEL = { all: "viewAll", unread: "viewUnread", mine: "viewMine" } as const;

const CHANNELS = ["", ...CHAT_CHANNELS.map((c) => c.key)];

// People: one row per customer, whichever channels they write on. Chats: one row per channel chat.
const GROUPS = ["customer", "chat"] as const;

const LABELS = [
  { key: "", text: "labelAll" },
  { key: "none", text: "labelNone" },
  { key: "open_lead", text: "labelOpenLead" },
  { key: "support", text: "support" },
  { key: "spam", text: "spam" },
] as const;

const EMPTY = {
  all: { title: "emptyAllTitle", body: "emptyAllBody" },
  unread: { title: "emptyUnreadTitle", body: "emptyUnreadBody" },
  mine: { title: "emptyMineTitle", body: "emptyMineBody" },
} as const;

export function ConversationList() {
  const t = useTranslations("Inbox");
  const labels = useLabels();
  const time = useTimeText();
  const params = useParams<{ id?: string }>();
  const [view, setView] = useState<(typeof VIEWS)[number]>("all");
  const [channel, setChannel] = useState<string>("");
  const [label, setLabel] = useState<string>("");
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("customer");
  const live = useInboxEvents();

  const conversations = useInfiniteQuery({
    queryKey: ["conversations", view, channel, label, group],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ view, group, limit: "30" });
      if (channel) query.set("provider", channel);
      if (label) query.set("label", label);
      if (pageParam) query.set("cursor", pageParam);
      return api<ConversationPage>("tenant", "GET", `/api/v1/conversations?${query}`);
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    refetchInterval: live ? false : 15_000, // polling fallback when the event stream is down
  });
  const items = conversations.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <aside
      aria-label={t("conversations")}
      className={cx(
        "min-h-0 w-full flex-col border-line bg-surface md:w-80 md:border-r lg:w-96",
        params.id ? "hidden md:flex" : "flex",
      )}
    >
      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-line px-4 pt-4 pb-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-semibold text-ink">{t("title")}</h1>
            <div className="flex items-center gap-3">
              <span
                className={cx("flex items-center gap-1.5 text-xs", live ? "text-success" : "text-ink-subtle")}
                title={live ? t("live") : t("pollTitle")}
              >
                <span className={cx("size-2 rounded-full", live ? "bg-success" : "bg-ink-subtle")} aria-hidden />
                {live ? t("live") : t("poll")}
              </span>
              <div className="inline-flex rounded-control border border-line p-0.5" role="group" aria-label={t("listBy")}>
                {GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={group === g}
                    onClick={() => setGroup(g)}
                    title={g === "customer" ? t("groupPeopleHint") : t("groupChatsHint")}
                    className={cx(
                      "rounded-[5px] px-2 py-0.5 text-xs font-medium transition-colors",
                      group === g ? "bg-primary-soft text-primary" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {g === "customer" ? t("groupPeople") : t("groupChats")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <TabList label={t("show")} fill className="mt-3">
            {VIEWS.map((v) => (
              <Tab key={v} value={v}>
                {t(VIEW_LABEL[v])}
              </Tab>
            ))}
          </TabList>
          <div className="mt-2 flex gap-1.5 overflow-x-auto" aria-label={t("channelGroup")}>
            {CHANNELS.map((c) => (
              <Chip key={c} onClick={() => setChannel(c)} selected={channel === c}>{c ? labels.channel(c) : t("allChannels")}</Chip>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5 overflow-x-auto" aria-label={t("sortedAs")}>
            {LABELS.map((l) => (
              <Chip key={l.key} onClick={() => setLabel(l.key)} selected={label === l.key}>
                {l.text === "support" || l.text === "spam" ? labels.classification(l.text) : t(l.text)}
              </Chip>
            ))}
          </div>
        </div>

        <TabPanel value={view} className="flex min-h-0 flex-1 flex-col">
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {conversations.isPending &&
              Array.from({ length: 5 }, (_, i) => (
                <li key={i} className="flex gap-3 px-4 py-3.5" aria-hidden>
                  <span className="size-10 animate-pulse rounded-full bg-sunken" />
                  <span className="flex-1 space-y-2 py-1">
                    <span className="block h-3.5 w-1/2 animate-pulse rounded bg-sunken" />
                    <span className="block h-3 w-4/5 animate-pulse rounded bg-sunken" />
                  </span>
                </li>
              ))}
            {!conversations.isPending && items.length === 0 && (
              <li>
                {label ? (
                  <EmptyState icon={Inbox} title={t("emptyFilterTitle")}>
                    {t("emptyFilterBody")}
                  </EmptyState>
                ) : (
                  <EmptyState icon={Inbox} title={t(EMPTY[view].title)}>
                    {t(EMPTY[view].body)}
                  </EmptyState>
                )}
              </li>
            )}
            {items.map((c) => {
              const byCustomer = group === "customer";
              const selected = params.id === c.id || (byCustomer && c.channels.some((ch) => ch.id === params.id));
              // In People view the row stands for the customer: count what's waiting on every channel.
              const unread = byCustomer ? c.channels.reduce((sum, ch) => sum + ch.unread_count, 0) : c.unread_count;
              const waiting = unread > 0;
              const others = byCustomer ? c.channels.filter((ch) => ch.id !== c.id) : [];
              return (
                <li key={c.id}>
                  <Link
                    href={`/inbox/${c.id}`}
                    aria-current={selected ? "page" : undefined}
                    className={cx(
                      "relative flex gap-3 px-4 py-3.5 transition-colors",
                      selected ? "bg-primary-soft" : "hover:bg-sunken/70",
                    )}
                  >
                    {waiting && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-attention" aria-hidden />}
                    <Avatar name={c.customer.display_name} channel={c.provider} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className={cx("truncate text-base", waiting ? "font-semibold text-ink" : "text-ink")}>
                            {c.customer.display_name}
                          </span>
                          {others.length > 0 && (
                            <span className="flex shrink-0 items-center gap-0.5" title={t("alsoOn", { channels: others.map((ch) => labels.channel(ch.provider)).join(", ") })}>
                              <span className="sr-only">{t("alsoOn", { channels: others.map((ch) => labels.channel(ch.provider)).join(", ") })}</span>
                              {others.slice(0, 3).map((ch) => (
                                <span key={ch.id} className={cx("size-2 rounded-full", CHANNEL_DOT[ch.provider] ?? "bg-ink-subtle")} aria-hidden />
                              ))}
                            </span>
                          )}
                        </span>
                        <span
                          className={cx(
                            "tabular shrink-0 text-xs",
                            waiting ? "rounded-full bg-attention-soft px-2 font-semibold text-attention-ink" : "text-ink-subtle",
                          )}
                          title={waiting ? t("waitingForReply") : undefined}
                        >
                          {time.listTime(c.last_message_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2">
                        <span className={cx("truncate text-sm", waiting ? "text-ink" : "text-ink-muted")}>{c.last_message_preview}</span>
                        {c.open_lead ? (
                          <span className="shrink-0">
                            <Pill tone={STAGE_TONE[c.open_lead.stage]}>{labels.stage(c.open_lead.stage)}</Pill>
                          </span>
                        ) : (
                          c.classification &&
                          c.classification !== "lead" && (
                            <span className="shrink-0">
                              <Pill>{labels.classification(c.classification)}</Pill>
                            </span>
                          )
                        )}
                        {waiting && (
                          <span className="tabular min-w-5 shrink-0 rounded-full bg-attention px-1.5 text-center text-xs leading-5 font-semibold text-on-attention">
                            <span className="sr-only">{t("unreadMessages")} </span>
                            {unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {conversations.hasNextPage && (
              <li className="p-3">
                <LoadMore onClick={() => conversations.fetchNextPage()}>{t("showOlder")}</LoadMore>
              </li>
            )}
          </ul>
        </TabPanel>
      </Tabs>
    </aside>
  );
}
