"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { type Authorized } from "@/lib/channels";
import { cx } from "@/lib/cx";
import type { PageChannel } from "@/lib/page-channel";

export function ChoosePages({
  channel,
  authorized,
  error,
  busy,
  onConnect,
  onRetry,
}: {
  channel: PageChannel;
  authorized: Authorized;
  error: string | null;
  busy: boolean;
  onConnect: (ids: string[]) => void;
  onRetry: () => void;
}) {
  const t = useTranslations("Connect");
  const selectable = authorized.pages.filter((p) => p.status === "connectable" || p.status === "connected_here");
  const [selected, setSelected] = useState<string[]>(selectable.length === 1 ? [selectable[0].id] : []);
  const remaining = authorized.limit === null ? Infinity : authorized.limit - authorized.used;
  const newCount = selected.filter((id) => authorized.pages.find((p) => p.id === id)?.status !== "connected_here").length;

  if (authorized.pages.length === 0) {
    return (
      <section>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("noPages")}</h1>
        <Alert tone="warning">{t("err_no_pages")}</Alert>
        <Button onClick={onRetry}>{t("loginAgain")}</Button>
      </section>
    );
  }

  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{t(`${channel}.chooseTitle`)}</h1>
      <p className="mt-2 mb-6 text-ink-muted">
        {authorized.limit === null ? t(`${channel}.pickAny`) : t(`${channel}.allows`, { limit: authorized.limit, used: authorized.used })}
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      <ul className="overflow-hidden rounded-panel border border-line bg-surface">
        {authorized.pages.map((page) => {
          const enabled = page.status === "connectable" || page.status === "connected_here";
          const checked = selected.includes(page.id);
          const note = t.has(`${channel}.status_${page.status}`) ? t(`${channel}.status_${page.status}`) : null;
          return (
            <li key={page.id} className="border-b border-line last:border-b-0">
              <label className={cx("flex items-start gap-3 px-4 py-3", enabled ? "cursor-pointer hover:bg-sunken/60" : "opacity-60")}>
                <input
                  type="checkbox"
                  className="mt-3 size-4 accent-[var(--sc-primary)]"
                  disabled={!enabled}
                  checked={checked}
                  onChange={(e) =>
                    setSelected((s) => (e.target.checked ? [...s, page.id] : s.filter((id) => id !== page.id)))
                  }
                />
                {page.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Facebook CDN avatar, not worth an image loader
                  <img src={page.picture} alt="" className="size-10 rounded-full object-cover" />
                ) : (
                  <Avatar name={page.name} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-ink">{page.name}</span>
                  {page.page_name && page.status !== "no_instagram" && (
                    <span className="block text-sm text-ink-muted">{t("linkedTo", { page: page.page_name })}</span>
                  )}
                  {note && (
                    <span className={cx("mt-0.5 flex items-start gap-1.5 text-sm", enabled ? "text-ink-muted" : "text-attention-ink")}>
                      {!enabled && <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
                      {note}
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {newCount > remaining && (
        <p className="mt-3 text-sm text-danger">{t(`${channel}.tooMany`)}</p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button onClick={() => onConnect(selected)} disabled={selected.length === 0 || newCount > remaining} loading={busy}>
          {selected.length > 1 ? t(`${channel}.connectMany`, { count: selected.length }) : t(`${channel}.connectOne`)}
        </Button>
        <Button variant="ghost" size="sm" onClick={onRetry}>
          {t("differentAccount")}
        </Button>
      </div>
    </section>
  );
}
