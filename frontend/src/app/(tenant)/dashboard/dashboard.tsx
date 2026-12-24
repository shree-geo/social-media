"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { SubscriptionPill } from "@/components/atoms/pill";
import { Alert } from "@/components/molecules/alert";
import { useMe } from "@/components/tenant-shell";
import { useDates } from "@/hooks/use-dates";
import { ApiError, api, type Me } from "@/lib/api";
import type { BusinessDetails } from "@/lib/business";
import { useCheckChannel, type ChannelCard, type ChannelsResponse } from "@/lib/channels";
import { cx } from "@/lib/cx";
import type { ConversationPage } from "@/lib/inbox";
import type { Dashboard, Period } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

import { PeriodPicker, SalesHero } from "./_report/sales-hero";
import { BusinessReport } from "./business-report";

function SubscriptionNotice({ subscription }: { subscription: Me["subscription"] }) {
  const d = useDates();
  const t = useTranslations("Dashboard");
  const { status, days_remaining, expiry_date } = subscription;
  const date = expiry_date ? d.bothDates(expiry_date) : "";
  if (status === "GRACE") {
    return (
      <Alert tone="warning" title={t("endedTitle")}>
        {t("endedText", { date })}
      </Alert>
    );
  }
  if (status === "EXPIRED") {
    return (
      <Alert tone="error" title={t("expiredTitle")}>
        {t("expiredText")}
      </Alert>
    );
  }
  if (days_remaining !== null && days_remaining <= 15) {
    return (
      <Alert tone="info" title={t("renewsTitle", { days: days_remaining })}>
        {t("renewsText", { date })}
      </Alert>
    );
  }
  return null;
}

// The setup order from ONBOARDING_AND_CHANNEL_SETUP.md §5. Steps light up as each module ships.
const STEPS = ["password", "business", "facebook", "whatsapp", "test", "products", "staff"] as const;

const CONNECT_LINKS: Record<string, string> = {
  facebook: "/channels/connect/messenger",
  whatsapp: "/channels/connect/whatsapp",
  products: "/products",
  staff: "/staff",
  business: "/settings",
};

/** The "test message" step: re-check the connection now, then message your Page or number to see it arrive. */
function TestStepAction({ connected }: { connected: ChannelCard[] }) {
  const t = useTranslations("Dashboard");
  const check = useCheckChannel();
  const [results, setResults] = useState<{ name: string; ok: boolean; note: string | null }[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  async function run() {
    setFailed(null);
    try {
      const rows = await Promise.all(connected.map((c) => check.mutateAsync(c.id)));
      setResults(rows.map((r) => ({ name: r.name ?? r.display_phone ?? t("channelDefault"), ok: r.health_status === "healthy", note: r.health_reason })));
    } catch (e) {
      setFailed(e instanceof ApiError ? e.message : t("checkFailed"));
    }
  }
  if (connected.length === 0) return <p className="mt-1 text-xs font-medium text-primary">{t("connectFirst")}</p>;
  return (
    <div className="mt-2 grid gap-2">
      <div>
        <Button size="sm" icon={RefreshCw} loading={check.isPending} onClick={run}>
          {t("checkConnection")}
        </Button>
      </div>
      {failed && <p role="alert" className="text-sm text-danger">{failed}</p>}
      {results && (
        <ul className="grid gap-1 text-sm" role="status">
          {results.map((r) => (
            <li key={r.name} className={r.ok ? "text-success" : "text-danger"}>
              {r.ok ? t("connectedReady", { name: r.name }) : `${r.name}: ${r.note ?? t("needsAttention")}`}
            </li>
          ))}
          {results.every((r) => r.ok) && <li className="text-ink-muted">{t("sendTestHint")}</li>}
        </ul>
      )}
    </div>
  );
}

function SetupSteps({ done, connected }: { done: Set<string>; connected: ChannelCard[] }) {
  const t = useTranslations("Dashboard");
  const next = STEPS.find((key) => !done.has(key));
  const progress = Math.round((done.size / STEPS.length) * 100);
  return (
    <section className="rounded-panel border border-line bg-surface">
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-lg font-semibold text-ink">{t("setupTitle")}</h2>
        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("setupProgress")}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
          <span className="tabular text-sm text-ink-muted">
            {t("stepsOf", { done: done.size, total: STEPS.length })}
          </span>
        </div>
      </header>
      <ol>
        {STEPS.map((key, index) => {
          const complete = done.has(key);
          const isNext = key === next;
          return (
            <li key={key} className={cx("flex gap-4 border-b border-line px-5 py-4 last:border-b-0", isNext && "bg-primary-soft/60")}>
              <span
                className={cx(
                  "tabular grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold",
                  complete ? "bg-success text-white" : isNext ? "bg-primary text-on-primary" : "border border-line-strong text-ink-subtle",
                )}
                aria-hidden
              >
                {complete ? <Check className="size-4" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx("font-medium", complete ? "text-ink-muted line-through decoration-ink-subtle" : "text-ink")}>
                  {t(`step_${key}`)}
                  <span className="sr-only">{complete ? t("srDone") : isNext ? t("srNext") : ""}</span>
                </p>
                <p className="text-sm text-ink-muted">{t(`step_${key}_body`)}</p>
                {isNext && !complete && key in CONNECT_LINKS && (
                  <Link
                    href={CONNECT_LINKS[key]}
                    className="mt-2 inline-flex min-h-9 items-center rounded-control bg-primary px-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
                  >
                    {t(`link_${key}`)}
                  </Link>
                )}
                {!complete && key === "test" && connected.length > 0 && <TestStepAction connected={connected} />}
                {isNext && !complete && !(key in CONNECT_LINKS) && key !== "test" && (
                  <p className="mt-1 text-xs font-medium text-primary">{t("availableSoon")}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function OwnerSetup() {
  const channels = useQuery({
    queryKey: ["channels"],
    queryFn: () => api<ChannelsResponse>("tenant", "GET", "/api/v1/channels"),
  });
  const done = new Set<string>(["password"]);
  const connected = channels.data?.items.filter((c) => c.status === "connected") ?? [];
  if (connected.some((c) => c.provider === "messenger")) done.add("facebook");
  if (connected.some((c) => c.provider === "whatsapp")) done.add("whatsapp");
  if (connected.some((c) => c.last_webhook_at)) done.add("test");
  const products = useQuery({
    queryKey: ["products", "any"],
    queryFn: () => api<{ items: unknown[] }>("tenant", "GET", "/api/v1/products?limit=1"),
  });
  if ((products.data?.items.length ?? 0) > 0) done.add("products");
  const staff = useQuery({
    queryKey: ["staff"],
    queryFn: () => api<unknown[]>("tenant", "GET", "/api/v1/users"),
  });
  if ((staff.data?.length ?? 0) > 1) done.add("staff"); // more than just the owner
  const business = useQuery({
    queryKey: ["business-details"],
    queryFn: () => api<BusinessDetails>("tenant", "GET", "/api/v1/settings/business"),
  });
  if (business.data?.complete) done.add("business"); // PAN/VAT and address filled in
  return <SetupSteps done={done} connected={connected} />;
}

type NeedRow = { key: string; count: number; hot: boolean; title: string; detail: string; href: string; action: string };

type DashboardT = ReturnType<typeof useTranslations<"Dashboard">>;

function waitedFor(iso: string | null, t: DashboardT): string {
  if (!iso) return "";
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return t("minutes", { n: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("hours", { n: hours });
  return t("days", { n: Math.round(hours / 24) });
}

/**
 * Everything that needs someone now, in one list: customers waiting, follow-ups due,
 * deliveries going out and money overdue. Collapses to one line when nothing is due.
 */
function NeedsNow({ me, report }: { me: Me; report: Dashboard | undefined }) {
  const t = useTranslations("Dashboard");
  const can = (p: string) => me.permissions.includes(p);
  const rider = me.roles.includes("DELIVERY");
  const waiting = useQuery({
    queryKey: ["conversations", "unread-count"],
    queryFn: () => api<ConversationPage>("tenant", "GET", "/api/v1/conversations?view=unread&limit=100"),
    enabled: can("conversation.read"),
  });
  const followups = useQuery({
    queryKey: ["lead-followups"],
    queryFn: () => api<{ overdue: number; today: number }>("tenant", "GET", "/api/v1/leads/followups/count"),
    enabled: can("lead.read"),
  });
  const deliveryView = rider ? "mine" : "today";
  const deliveries = useQuery({
    queryKey: ["deliveries", deliveryView, "count"],
    queryFn: () => api<{ items: unknown[] }>("tenant", "GET", `/api/v1/deliveries?view=${deliveryView}&limit=100`),
    enabled: can("delivery.read"),
  });

  const loading = [waiting, followups, deliveries].some((q) => q.isPending && q.fetchStatus !== "idle");
  const rows: NeedRow[] = [];
  const chats = waiting.data?.items ?? [];
  if (chats.length) {
    const oldest = [...chats].sort((a, b) => (a.last_message_at ?? "").localeCompare(b.last_message_at ?? ""))[0];
    rows.push({
      key: "waiting",
      count: chats.length,
      hot: true,
      title: t("waitingTitle", { count: chats.length }),
      detail: t("waitingDetail", { name: oldest.customer.display_name, time: waitedFor(oldest.last_message_at, t) }),
      href: "/inbox",
      action: t("openInbox"),
    });
  }
  const due = (followups.data?.overdue ?? 0) + (followups.data?.today ?? 0);
  if (due) {
    const overdue = followups.data?.overdue ?? 0;
    rows.push({
      key: "followups",
      count: due,
      hot: overdue > 0,
      title: t("followupsTitle", { count: due }),
      detail: overdue ? t("followupsOverdue", { overdue }) : t("followupsToday"),
      href: "/leads?tab=followups",
      action: t("seeLeads"),
    });
  }
  const trips = deliveries.data?.items.length ?? 0;
  if (trips) {
    rows.push({
      key: "deliveries",
      count: trips,
      hot: false,
      title: rider ? t("deliveriesMine", { count: trips }) : t("deliveriesSend", { count: trips }),
      detail: rider ? t("deliveriesMineDetail") : t("deliveriesSendDetail"),
      href: "/deliveries",
      action: rider ? t("start") : t("seeDeliveries"),
    });
  }
  if (report && report.snapshot.overdue_invoices > 0) {
    const n = report.snapshot.overdue_invoices;
    rows.push({
      key: "overdue",
      count: n,
      hot: true,
      title: t("overdueTitle", { count: n }),
      detail: t("overdueDetail", { amount: formatMoney(report.snapshot.overdue, report.currency) }),
      href: "/orders",
      action: t("seeOrders"),
    });
  }

  if (loading) return <div className="h-48 animate-pulse rounded-panel bg-nav/80" aria-hidden />;

  if (!rows.length) {
    return (
      <section className="flex items-center gap-4 rounded-panel bg-nav px-5 py-4 text-nav-ink">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-nav-active">
          <Check className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-semibold">{t("caughtUp")}</h2>
          <p className="text-sm text-nav-ink-muted">{t("nothingDue")}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-panel bg-nav px-5 pt-4 pb-1 text-nav-ink" aria-labelledby="needs-now">
      <header className="mb-1 flex items-baseline justify-between gap-3">
        <h2 id="needs-now" className="font-semibold">{t("needsNow")}</h2>
        <span className="text-xs text-nav-ink-muted">{t("updatesOnItsOwn")}</span>
      </header>
      <ul>
        {rows.map((r) => (
          <li key={r.key} className="border-t border-nav-line">
            <Link href={r.href} className="group grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 py-3">
              <span className={cx("figure text-right text-2xl", r.hot ? "text-attention" : "text-nav-ink")}>{r.count}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{r.title}</span>
                <span className="block truncate text-sm text-nav-ink-muted">{r.detail}</span>
              </span>
              <span className="hidden rounded-control border border-nav-line px-3 py-1.5 text-sm font-medium whitespace-nowrap group-hover:bg-nav-hover sm:inline-block">
                {r.action}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const d = useDates();
  const t = useTranslations("Dashboard");
  const me = useMe(); // session checks and redirects live in TenantShell
  const [period, setPeriod] = useState<Period>("7d");
  const canReadReports = me.data?.permissions.includes("report.read") ?? false;
  const report = useQuery({
    queryKey: ["reports", "dashboard", period],
    queryFn: () => api<Dashboard>("tenant", "GET", `/api/v1/reports/dashboard?period=${period}`),
    placeholderData: (previous) => previous,
    enabled: canReadReports,
  });
  if (!me.data) return null;
  const isOwner = me.data.roles.some((r) => r === "OWNER" || r === "ADMIN");
  const firstName = me.data.full_name.split(" ")[0];
  const today = new Date();

  return (
    <div className={cx("mx-auto grid w-full min-w-0 gap-6 [&>*]:min-w-0", canReadReports ? "max-w-6xl" : "max-w-3xl")}>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-title">{t("greeting", { name: firstName })}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted">
            <span>
              {t(`weekday_${today.getDay()}`)}, {d.bsDate(today)}{" "}
              <span className="text-ink-subtle">({d.adDay(today)})</span>
            </span>
            {me.data.subscription.status !== "ACTIVE" && <SubscriptionPill status={me.data.subscription.status} />}
          </p>
        </div>
        {canReadReports && <PeriodPicker period={period} onChange={setPeriod} />}
      </header>
      <SubscriptionNotice subscription={me.data.subscription} />
      <div className={cx("grid min-w-0 items-start gap-6", canReadReports && "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]")}>
        <NeedsNow me={me.data} report={report.data} />
        {canReadReports && <SalesHero report={report} period={period} />}
      </div>
      {canReadReports && <BusinessReport report={report} period={period} />}
      {isOwner && <OwnerSetup />}
    </div>
  );
}
