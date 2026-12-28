"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Plug, RefreshCw, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Avatar, ChannelTag } from "@/components/atoms/avatar";
import { Button, buttonClass } from "@/components/atoms/button";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useTimeText } from "@/hooks/use-time-text";
import { ApiError, api } from "@/lib/api";
import { useCheckChannel, type ChannelCard, type ChannelsResponse } from "@/lib/channels";
import { cx } from "@/lib/cx";

const HEALTH = {
  healthy: { icon: CheckCircle2, className: "text-success" },
  pending: { icon: Clock, className: "text-attention-ink" },
  action_needed: { icon: AlertTriangle, className: "text-danger" },
  disconnected: { icon: Unplug, className: "text-ink-subtle" },
} as const;

function DisconnectDialog({ channel, onClose }: { channel: ChannelCard; onClose: () => void }) {
  const t = useTranslations("Channels");
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const name = channel.name ?? t("thisChannel");
  const disconnect = useMutation({
    mutationFn: () => api("tenant", "POST", `/api/v1/channels/${channel.id}/disconnect`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      onClose();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t("couldntDisconnect")),
  });
  return (
    <Modal title={t("disconnectTitle", { name })} onClose={onClose}>
      <p className="text-sm text-ink-muted">{t(channel.provider === "whatsapp" ? "disconnectBody_whatsapp" : channel.provider === "instagram" ? "disconnectBody_instagram" : "disconnectBody_messenger")}</p>
      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <label htmlFor="confirm-name" className="mt-4 mb-1.5 block text-sm font-medium text-ink">
        {t.rich("typeToConfirm", { name, b: (chunks) => <strong>{chunks}</strong> })}
      </label>
      <input
        id="confirm-name"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        className="w-full rounded-control border border-line-strong bg-surface px-3 py-2.5 text-base text-ink focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none"
      />
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t("keepConnected")}
        </Button>
        <Button variant="danger" disabled={typed.trim() !== name} loading={disconnect.isPending} onClick={() => disconnect.mutate()}>
          {t("disconnect")}
        </Button>
      </div>
    </Modal>
  );
}

function ChannelRow({ channel, onDisconnect }: { channel: ChannelCard; onDisconnect: () => void }) {
  const t = useTranslations("Channels");
  const time = useTimeText();
  const check = useCheckChannel();
  const health = HEALTH[channel.health_status] ?? HEALTH.healthy;
  const Icon = health.icon;
  const connected = channel.status === "connected";
  return (
    <li className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4 last:border-b-0">
      <Avatar name={channel.name ?? "?"} channel={channel.provider} size="lg" />
      <div className="min-w-56 flex-1">
        <p className="truncate font-semibold text-ink">{channel.name ?? channel.display_phone}</p>
        <ChannelTag channel={channel.provider} />
        <p className={cx("mt-1 flex items-center gap-1.5 text-sm", health.className)}>
          <Icon className="size-4" aria-hidden />
          {t(`health_${channel.health_status in HEALTH ? channel.health_status : "healthy"}`)}
        </p>
        {channel.health_reason && channel.health_status !== "healthy" && (
          <p className="mt-0.5 text-sm text-ink-muted">{channel.health_reason}</p>
        )}
        {channel.provider === "whatsapp" && (
          <p className="mt-0.5 text-sm text-ink-muted">
            {channel.display_phone}
            {channel.coexistence ? t("alsoOnApp") : ""}
            {channel.name_status && channel.name_status.toUpperCase() !== "APPROVED" ? t("nameReview") : ""}
          </p>
        )}
      </div>
      {connected && (
        <dl className="tabular grid grid-cols-2 gap-x-6 text-sm">
          <dt className="text-ink-subtle">{t("messagesToday")}</dt>
          <dt className="text-ink-subtle">{t("lastMessage")}</dt>
          <dd className="font-medium text-ink">{channel.messages_today}</dd>
          <dd className="font-medium text-ink">{channel.last_webhook_at ? time.listTime(channel.last_webhook_at) : t("none")}</dd>
        </dl>
      )}
      <div className="ml-auto flex flex-wrap gap-2">
        {(channel.health_status === "action_needed" || !connected) && (
          <Link
            href={`/channels/connect/${channel.provider}`}
            className="inline-flex min-h-9 items-center rounded-control bg-primary px-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            {t("reconnect")}
          </Link>
        )}
        {connected && channel.health_status !== "pending" && (
          <Button size="sm" variant="secondary" icon={RefreshCw} loading={check.isPending} onClick={() => check.mutate(channel.id)}>
            {t("checkNow")}
          </Button>
        )}
        {connected && (
          <Button size="sm" variant="ghost" onClick={onDisconnect}>
            {t("disconnect")}
          </Button>
        )}
      </div>
      {check.isError && (
        <p role="alert" className="basis-full text-sm text-danger">
          {check.error instanceof ApiError ? check.error.message : t("checkFailed")}
        </p>
      )}
      {check.isSuccess && check.data.health_status === "healthy" && (
        <p role="status" className="basis-full text-sm text-success">
          {t("checkedOk")}
        </p>
      )}
    </li>
  );
}

export function ChannelsView() {
  const t = useTranslations("Channels");
  const [disconnecting, setDisconnecting] = useState<ChannelCard | null>(null);
  const channels = useQuery({
    queryKey: ["channels"],
    queryFn: () => api<ChannelsResponse>("tenant", "GET", "/api/v1/channels"),
  });
  const data = channels.data;
  const atLimit = data?.messenger_limit != null && data.messenger_used >= data.messenger_limit;
  const instagram = data?.providers.find((p) => p.key === "instagram");

  return (
    <PageFrame width="form">
      <PageHeader title={t("title")} description={t("description")} />

      {channels.error && <Alert tone="error">{t("loadFailed")}</Alert>}

      {data && (
        <>
          {data.items.length === 0 ? (
            <div className="mb-6 rounded-panel border border-line bg-surface">
              <EmptyState icon={Plug} title={t("noChannels")}>
                {t("noChannelsBody")}
              </EmptyState>
            </div>
          ) : (
            <ul className="mb-6 overflow-hidden rounded-panel border border-line bg-surface">
              {data.items.map((c) => (
                <ChannelRow key={c.id} channel={c} onDisconnect={() => setDisconnecting(c)} />
              ))}
            </ul>
          )}

          <h2 className="mb-3 text-lg font-semibold text-ink">{t("addChannel")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-panel border border-line bg-surface p-5">
              <ChannelTag channel="messenger" />
              <p className="mt-1 font-semibold text-ink">{t("fbPage")}</p>
              <p className="mt-1 text-sm text-ink-muted">{t("fbPageBody")}</p>
              {!data.messenger_available ? (
                <p className="mt-4 text-sm text-ink-subtle">{t("fbWaiting")}</p>
              ) : atLimit ? (
                <p className="mt-4 text-sm text-attention-ink">{t("fbLimit", { limit: data.messenger_limit ?? 0 })}</p>
              ) : (
                <Link
                  href="/channels/connect/messenger"
                  className={cx(buttonClass("primary"), "mt-4")}
                >
                  {t("connectFb")}
                </Link>
              )}
            </div>
            <div className="rounded-panel border border-line bg-surface p-5">
              <ChannelTag channel="whatsapp" />
              <p className="mt-1 font-semibold text-ink">{t("whatsapp")}</p>
              <p className="mt-1 text-sm text-ink-muted">{t("waBody")}</p>
              {!data.whatsapp_available ? (
                <p className="mt-4 text-sm text-ink-subtle">{t("waWaiting")}</p>
              ) : data.whatsapp_limit != null && data.whatsapp_used >= data.whatsapp_limit ? (
                <p className="mt-4 text-sm text-attention-ink">{t("waLimit", { limit: data.whatsapp_limit })}</p>
              ) : (
                <Link
                  href="/channels/connect/whatsapp"
                  className={cx(buttonClass("primary"), "mt-4")}
                >
                  {t("connectWa")}
                </Link>
              )}
            </div>
            {instagram && (
              <div className="rounded-panel border border-line bg-surface p-5">
                <ChannelTag channel="instagram" />
                <p className="mt-1 font-semibold text-ink">{t("instagram")}</p>
                <p className="mt-1 text-sm text-ink-muted">{t("igBody")}</p>
                {!instagram.available ? (
                  <p className="mt-4 text-sm text-ink-subtle">{t("igWaiting")}</p>
                ) : instagram.limit != null && instagram.used >= instagram.limit ? (
                  <p className="mt-4 text-sm text-attention-ink">{t("igLimit", { limit: instagram.limit })}</p>
                ) : (
                  <Link
                    href="/channels/connect/instagram"
                    className={cx(buttonClass("primary"), "mt-4")}
                  >
                    {t("connectIg")}
                  </Link>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {disconnecting && <DisconnectDialog channel={disconnecting} onClose={() => setDisconnecting(null)} />}
    </PageFrame>
  );
}
