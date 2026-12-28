"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  Home,
  LogOut,
  MessagesSquare,
  Menu,
  Package,
  Plug,
  Settings,
  ShoppingBag,
  Target,
  X,
  Truck,
  ClipboardList,
  MailWarning,
  Send,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { LanguageSwitch } from "@/components/molecules/language-switch";
import { ThemeSwitch, useThemeLabels } from "@/components/molecules/theme-switch";
import { SuspendedNotice } from "@/components/suspended-notice";
import { brand } from "@/config/brand";
import { useHydrated } from "@/hooks/use-hydrated";
import { ApiError, api, type Me } from "@/lib/api";
import { cx } from "@/lib/cx";
import type { ConversationPage } from "@/lib/inbox";

type NavGroup = "sell" | "deliver" | "setup" | null;
type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: string | null;
  phone: boolean;
  group: NavGroup;
  badge?: number;
  /** "attention" (coral) only when a customer is waiting; other counts stay quiet. */
  badgeTone?: "attention" | "quiet";
};

// ``phone``: may be a phone tab (the first four someone can see); the rest are under "More" there.
export const NAV: Omit<NavItem, "badge" | "badgeTone">[] = [
  { href: "/dashboard", label: "Home", icon: Home, permission: null, phone: true, group: null },
  { href: "/inbox", label: "Inbox", icon: MessagesSquare, permission: "conversation.read", phone: true, group: "sell" },
  { href: "/not-sent", label: "Not sent", icon: MailWarning, permission: "conversation.read", phone: false, group: "sell" },
  { href: "/followups", label: "Follow-ups", icon: Send, permission: "lead.read", phone: false, group: "sell" },
  { href: "/leads", label: "Leads", icon: Target, permission: "lead.read", phone: true, group: "sell" },
  { href: "/orders", label: "Orders", icon: ShoppingBag, permission: "order.read", phone: true, group: "sell" },
  { href: "/customers", label: "Customers", icon: Users, permission: "customer.read", phone: true, group: "sell" },
  { href: "/deliveries", label: "Deliveries", icon: Truck, permission: "delivery.read", phone: true, group: "deliver" },
  { href: "/payments", label: "Payments", icon: Wallet, permission: "payment.read", phone: false, group: "deliver" },
  { href: "/products", label: "Products", icon: Package, permission: "product.read", phone: false, group: "setup" },
  { href: "/channels", label: "Channels", icon: Plug, permission: "channel.manage", phone: false, group: "setup" },
  { href: "/staff", label: "Staff", icon: UserCog, permission: "user.manage", phone: false, group: "setup" },
  { href: "/activity", label: "Activity", icon: ClipboardList, permission: "audit.read", phone: false, group: "setup" },
  { href: "/settings", label: "Settings", icon: Settings, permission: "settings.manage", phone: false, group: "setup" },
];

const PHONE_TABS = 4;

/** Splits the items someone may see into phone tabs (first four ``phone`` items) and the "More" list. */
export function splitPhoneNav<T extends Pick<NavItem, "phone">>(items: T[]): { tabs: T[]; more: T[] } {
  const tabs = items.filter((item) => item.phone).slice(0, PHONE_TABS);
  return { tabs, more: items.filter((item) => !tabs.includes(item)) };
}

const MORE: NavItem = { href: "/more", label: "More", icon: Menu, permission: null, phone: true, group: null };

export function useMe() {
  const query = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("tenant", "GET", "/api/v1/auth/me") });
  // Pages render before this loads. If it arrived before hydration finished, the browser would draw
  // buttons the server HTML does not have, so hold the data back until hydration is done.
  const hydrated = useHydrated();
  return hydrated ? query : { ...query, data: undefined };
}

/** Number of conversations with unread customer messages (shown on the Inbox tab). */
function useWaitingCount(enabled: boolean): number {
  const waiting = useQuery({
    queryKey: ["conversations", "unread-count"],
    queryFn: () => api<ConversationPage>("tenant", "GET", "/api/v1/conversations?view=unread&limit=100"),
    enabled,
    refetchInterval: 30_000,
  });
  return waiting.data?.items.length ?? 0;
}

/** Your open leads with a follow-up overdue or due today (shown on the Leads tab). */
function useFollowupCount(enabled: boolean): number {
  const count = useQuery({
    queryKey: ["lead-followups"],
    queryFn: () => api<{ overdue: number; today: number }>("tenant", "GET", "/api/v1/leads/followups/count"),
    enabled,
    refetchInterval: 60_000,
  });
  return (count.data?.overdue ?? 0) + (count.data?.today ?? 0);
}

/** Drafted follow-ups waiting for a person (shown on the Follow-ups item). */
function useFollowupSuggestionCount(enabled: boolean): number {
  const count = useQuery({
    queryKey: ["followups-count"],
    queryFn: () => api<{ pending: number }>("tenant", "GET", "/api/v1/followups/count"),
    enabled,
    refetchInterval: 120_000,
  });
  return count.data?.pending ?? 0;
}

/** Deliveries due today or not yet scheduled (a rider sees only their own). */
function useDeliveryCount(enabled: boolean, rider: boolean): number {
  const view = rider ? "mine" : "today";
  const due = useQuery({
    queryKey: ["deliveries", view, "count"],
    queryFn: () => api<{ items: unknown[] }>("tenant", "GET", `/api/v1/deliveries?view=${view}&limit=100`),
    enabled,
    refetchInterval: 120_000,
  });
  return due.data?.items.length ?? 0;
}

type Notice = { key: string; text: string; href: string };

/**
 * Lead events from the live stream: refresh lead screens anywhere in the app, and tell the
 * owner when a lead is given to them or a follow-up comes due.
 */
function useLeadEvents(enabled: boolean, userId: string | undefined): [Notice[], (key: string) => void] {
  const queryClient = useQueryClient();
  const [notices, setNotices] = useState<Notice[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const source = new EventSource("/api/v1/events/stream", { withCredentials: true });
    const handle = (event: MessageEvent<string>) => {
      const data = JSON.parse(event.data) as { type: string; lead_id?: string; lead_number?: string; assigned_to_user_id?: string | null };
      void queryClient.invalidateQueries({ queryKey: ["leads"] });
      void queryClient.invalidateQueries({ queryKey: ["lead-followups"] });
      if (data.lead_id) void queryClient.invalidateQueries({ queryKey: ["lead", data.lead_id] });
      if (!data.lead_id || !userId || data.assigned_to_user_id !== userId) return;
      const text =
        data.type === "lead.followup_due"
          ? `Time to follow up${data.lead_number ? ` on ${data.lead_number}` : ""}`
          : data.type === "lead.assigned"
            ? "A lead was given to you"
            : null;
      if (!text) return;
      const key = `${data.type}-${data.lead_id}-${Date.now()}`;
      setNotices((list) => [...list.slice(-2), { key, text, href: `/leads/${data.lead_id}` }]);
      setTimeout(() => setNotices((list) => list.filter((n) => n.key !== key)), 10_000);
    };
    for (const type of ["lead.created", "lead.updated", "lead.assigned", "lead.followup_due"]) source.addEventListener(type, handle);
    return () => source.close();
  }, [enabled, userId, queryClient]);
  return [notices, (key) => setNotices((list) => list.filter((n) => n.key !== key))];
}

// Reads the URL, so it sits in its own Suspense boundary: on dynamic routes the pathname
// is only known at request time, and the rest of the shell can still be prerendered.
function NavLinks({ items, variant }: { items: NavItem[]; variant: "side" | "bottom" }) {
  const pathname = usePathname();
  if (variant === "side") return <SideGroups items={items} isActive={(href) => pathname.startsWith(href)} />;
  return items.map((item) => (
    <NavLink key={item.href} item={item} variant={variant} active={pathname.startsWith(item.href)} />
  ));
}

/** Side navigation in groups, each with a small sentence-case heading. */
function SideGroups({ items, isActive }: { items: NavItem[]; isActive: (href: string) => boolean }) {
  const t = useTranslations("Nav");
  const groups: { group: NavGroup; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups.map(({ group, items: groupItems }) => (
    <div key={group ?? "top"} className="flex flex-col gap-0.5">
      {group && <p className="px-3 pt-3 pb-1 text-xs font-medium text-nav-ink-muted">{t(`group_${group}`)}</p>}
      {groupItems.map((item) => (
        <NavLink key={item.href} item={item} variant="side" active={isActive(item.href)} />
      ))}
    </div>
  ));
}

function NavLink({ item, variant, active }: { item: NavItem; variant: "side" | "bottom"; active: boolean }) {
  const label = useNavLabel()(item);
  const Icon = item.icon;
  const quiet = item.badgeTone === "quiet";
  const badge = item.badge ? (
    <span
      className={cx(
        "tabular min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold",
        quiet ? (variant === "side" ? "bg-nav-active text-nav-ink" : "bg-primary-soft text-primary") : "bg-attention text-on-attention",
      )}
    >
      {item.badge > 99 ? "99+" : item.badge}
    </span>
  ) : null;
  if (variant === "side") {
    return (
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "relative flex items-center gap-3 rounded-control px-3 py-2 text-base transition-colors",
          active ? "bg-nav-active font-semibold text-nav-ink" : "text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink",
        )}
      >
        {active && <span className="absolute inset-y-2 -left-2 w-1 rounded-r-full bg-nav-marker" aria-hidden />}
        <Icon className="size-[1.15rem]" aria-hidden />
        <span className="flex-1">{label}</span>
        {badge}
      </Link>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx("relative flex flex-col items-center gap-0.5 py-2 text-xs", active ? "font-semibold text-primary" : "text-ink-muted")}
    >
      <span className="relative">
        <Icon className="size-6" aria-hidden />
        {badge && <span className="absolute -top-1.5 -right-3">{badge}</span>}
      </span>
      {label}
    </Link>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length ? (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() : "";
}

/** The label of a navigation item in the chosen language (keyed by its path: "/not-sent" is "not-sent"). */
export function useNavLabel() {
  const t = useTranslations("Nav");
  return (item: Pick<NavItem, "href">) => t(item.href.slice(1));
}

/** Role names, in the chosen language. */
export function useRoleName() {
  const t = useTranslations("Roles");
  return (roles: string[]) => roles.map((r) => (t.has(r) ? t(r) : r.charAt(0) + r.slice(1).toLowerCase())).join(", ");
}

export function TenantShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const tNav = useTranslations("Nav");
  const tCommon = useTranslations("Common");
  const tShell = useTranslations("Shell");
  const roleName = useRoleName();
  const themeLabels = useThemeLabels();
  const me = useMe();
  const canReadInbox = me.data?.permissions.includes("conversation.read") ?? false;
  const waiting = useWaitingCount(canReadInbox && !me.data?.must_change_password);
  const canReadLeads = (me.data?.permissions.includes("lead.read") ?? false) && !me.data?.must_change_password;
  const followups = useFollowupCount(canReadLeads);
  const rider = me.data?.roles.includes("DELIVERY") ?? false;
  const canReadDeliveries = (me.data?.permissions.includes("delivery.read") ?? false) && !me.data?.must_change_password;
  const deliveriesDue = useDeliveryCount(canReadDeliveries, rider);
  const suggestions = useFollowupSuggestionCount(canReadLeads);
  const [notices, dismiss] = useLeadEvents(canReadLeads, me.data?.user_id);
  const loadFailed = me.isError && !(me.error instanceof ApiError && me.error.status === 401);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace("/login");
    if (me.data?.must_change_password) router.replace("/change-password");
  }, [me.error, me.data, router]);

  // Always render the page below (children): Next.js renders and validates each route
  // segment, and pages handle their own loading states. Only the shell's account details wait.
  const allowed = new Set(me.data?.permissions ?? []);
  const nav: NavItem[] = NAV.filter((item) => item.permission === null || allowed.has(item.permission)).map((item) => ({
    ...item,
    badge: item.href === "/inbox" ? waiting : item.href === "/leads" ? followups : item.href === "/followups" ? suggestions : item.href === "/deliveries" ? deliveriesDue : undefined,
    badgeTone: item.href === "/inbox" ? "attention" : "quiet",
  }));

  const { tabs } = splitPhoneNav(nav);
  const phoneNav = [...tabs, MORE]; // More always shows: it holds your account and Log out

  async function logout() {
    await api("tenant", "POST", "/api/v1/auth/logout").catch(() => undefined);
    router.replace("/login");
  }

  if (me.data && me.data.subscription.access === "blocked" && !me.data.must_change_password) {
    return <SuspendedNotice me={me.data} onLogout={logout} />;
  }

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden bg-nav text-nav-ink md:flex">
        <div className="mx-3 flex items-center gap-3 border-b border-nav-line px-1 pt-5 pb-4">
          <BrandMark className="size-9 shrink-0 ring-1 ring-nav-line" />
          <div className="min-w-0">
            {me.data ? (
              <p className="truncate font-semibold text-nav-ink">{me.data.business_name}</p>
            ) : (
              <span className="block h-4 w-32 animate-pulse rounded bg-nav-hover" aria-hidden />
            )}
            <p className="truncate text-xs text-nav-ink-muted">{brand.name}</p>
          </div>
        </div>
        <nav aria-label={tNav("main")} className="flex flex-col gap-1 overflow-y-auto px-2 pt-2">
          <Suspense fallback={<SideGroups items={nav} isActive={() => false} />}>
            <NavLinks items={nav} variant="side" />
          </Suspense>
        </nav>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-nav-line px-4 pt-3">
          <span className="text-xs font-medium text-nav-ink-muted">{tCommon("theme")}</span>
          <ThemeSwitch tone="nav" labels={themeLabels} />
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pt-2">
          <span className="text-xs font-medium text-nav-ink-muted">{tCommon("language")}</span>
          <LanguageSwitch tone="nav" />
        </div>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-nav-active text-xs font-semibold text-nav-ink" aria-hidden>
            {initials(me.data?.full_name ?? "")}
          </span>
          <Link href="/account" className="min-w-0 flex-1 rounded-control hover:opacity-90" title={tCommon("myAccount")}>
            <p className="truncate text-sm font-medium text-nav-ink">{me.data?.full_name ?? "\u00a0"}</p>
            <p className="truncate text-xs text-nav-ink-muted">{me.data ? roleName(me.data.roles) : "\u00a0"}</p>
          </Link>
          <button
            onClick={logout}
            className="grid size-8 shrink-0 place-items-center rounded-control text-nav-ink-muted hover:bg-nav-hover hover:text-nav-ink"
            aria-label={tCommon("logOut")}
            title={tCommon("logOut")}
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </aside>

      {/* No top bar on phones: each screen has its own header, and the business name and
          "Log out" live under More, away from the thumb. */}
      <div className="flex min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)] md:pt-0">
        {loadFailed && (
          <p role="alert" className="border-b border-danger/30 bg-danger-soft px-4 py-2 text-sm text-danger">
            {tShell("loadFailed")}
          </p>
        )}
        <div className="flex min-h-0 flex-1 flex-col pb-16 md:pb-0">{children}</div>
      </div>

      {notices.length > 0 && (
        <div className="fixed right-4 bottom-20 z-notice flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-4" aria-live="polite">
          {notices.map((n) => (
            <div key={n.key} className="flex items-center gap-3 rounded-panel border border-line bg-surface p-3 shadow-lg">
              <BellRing className="size-5 shrink-0 text-primary" aria-hidden />
              <Link href={n.href} onClick={() => dismiss(n.key)} className="min-w-0 flex-1 font-medium text-ink hover:text-primary">
                {n.text}
              </Link>
              <button type="button" onClick={() => dismiss(n.key)} className="grid size-8 place-items-center rounded-control text-ink-muted hover:bg-sunken" aria-label={tCommon("dismiss")}>
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Phone navigation: most staff use the app on a phone. */}
      <nav
        aria-label={tNav("main")}
        className="fixed inset-x-0 bottom-0 z-sticky grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        style={{ gridTemplateColumns: `repeat(${phoneNav.length}, minmax(0, 1fr))` }}
      >
        <Suspense fallback={phoneNav.map((item) => <NavLink key={item.href} item={item} variant="bottom" active={false} />)}>
          <NavLinks items={phoneNav} variant="bottom" />
        </Suspense>
      </nav>
    </div>
  );
}
