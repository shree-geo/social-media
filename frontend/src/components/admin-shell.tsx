"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Inbox, LayoutDashboard, LogOut, Mail, MailWarning, Package, Settings, UserRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";

import { BrandMark } from "@/components/atoms/brand-mark";
import { CountBadge } from "@/components/atoms/count-badge";
import { SidebarFooter } from "@/components/molecules/sidebar-footer";
import { SidebarGroup } from "@/components/molecules/sidebar-group";
import { SidebarLink } from "@/components/molecules/sidebar-link";
import { ThemeSwitch } from "@/components/molecules/theme-switch";
import { brand } from "@/config/brand";
import { useLabels } from "@/hooks/use-labels";
import { useWaitingRequests } from "@/hooks/use-waiting-requests";
import { ApiError, api, type PlatformMe } from "@/lib/api";

type AdminNavItem = { href: string; label: "overview" | "businesses" | "packages" | "requests" | "failedIncoming" | "emails" | "settings" | "myAccount"; icon: LucideIcon; exact: boolean; hideFor?: string };

/** Grouped like the business app's sidebar. Headings show from `lg` up; on a phone the items scroll as one row. */
const NAV_GROUPS: { label: "navPlatform" | "navMonitoring" | "navAccount"; items: AdminNavItem[] }[] = [
  {
    label: "navPlatform",
    items: [
      { href: "/admin/overview", label: "overview", icon: LayoutDashboard, exact: true, hideFor: "PLATFORM_SUPPORT" },
      { href: "/admin/tenants", label: "businesses", icon: Building2, exact: false },
      { href: "/admin/plans", label: "packages", icon: Package, exact: false },
      { href: "/admin/requests", label: "requests", icon: Inbox, exact: true },
    ],
  },
  {
    label: "navMonitoring",
    items: [
      { href: "/admin/deliveries", label: "failedIncoming", icon: MailWarning, exact: true, hideFor: "PLATFORM_SUPPORT" },
      { href: "/admin/emails", label: "emails", icon: Mail, exact: true, hideFor: "PLATFORM_SUPPORT" },
    ],
  },
  {
    label: "navAccount",
    items: [
      { href: "/admin/settings", label: "settings", icon: Settings, exact: true },
      { href: "/admin/account", label: "myAccount", icon: UserRound, exact: true },
    ],
  },
];

function AdminNav({ role }: { role?: string }) {
  const t = useTranslations("Admin");
  const pathname = usePathname();
  const waiting = useWaitingRequests(role !== undefined);
  const isActive = (item: AdminNavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));
  return NAV_GROUPS.map((group) => {
    const items = group.items.filter((item) => item.hideFor !== role);
    if (items.length === 0) return null;
    return (
      <SidebarGroup key={group.label} label={t(group.label)} className="contents lg:flex" labelClassName="hidden lg:block">
        {items.map((item) => (
          <AdminNavLink key={item.href} item={item} active={isActive(item)} count={item.label === "requests" && waiting ? waiting.contact + waiting.deletion : 0} />
        ))}
      </SidebarGroup>
    );
  });
}

function AdminNavLink({ item, active, count = 0 }: { item: AdminNavItem; active: boolean; count?: number }) {
  const t = useTranslations("Admin");
  return (
    <SidebarLink href={item.href} icon={item.icon} active={active} badge={<CountBadge count={count} />} markerClass="hidden lg:block">
      {t(item.label)}
    </SidebarLink>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Admin");
  const labels = useLabels();
  const router = useRouter();
  const me = useQuery({
    queryKey: ["platform-me"],
    queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me"),
  });

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace("/admin/login");
    if (me.data?.must_change_password) router.replace("/admin/change-password");
    // Our team must have two-step login on before using the console.
    else if (me.data?.mfa_required && !me.data.mfa_enabled && window.location.pathname !== "/admin/account") router.replace("/admin/account");
  }, [me.error, me.data, router]);

  // Always render the page below (children); see TenantShell for why.

  async function logout() {
    await api("platform", "POST", "/api/v1/platform/auth/logout").catch(() => undefined);
    router.replace("/admin/login");
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      {/* Same brand menu colours as the business app; the "Admin" badge next to the logo tells them apart. */}
      <aside className="flex shrink-0 flex-col border-b border-nav-line bg-nav text-nav-ink lg:shadow-nav lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:pt-5 lg:pb-2">
          <p className="flex items-center gap-2 font-semibold">
            <BrandMark className="size-8" />
            {brand.name}
            <span className="rounded-full bg-nav-active px-2 py-0.5 text-xs font-semibold">{t("adminSuffix")}</span>
          </p>
          <div className="flex items-center gap-1 lg:hidden">
            <ThemeSwitch tone="nav" />
            <button onClick={logout} className="grid size-10 place-items-center rounded-control" aria-label={t("logOut")}>
              <LogOut className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <nav aria-label={t("navLabel")} className="flex gap-1 overflow-x-auto px-2 pb-2 lg:mt-2 lg:flex-col lg:gap-px lg:pb-0">
          <Suspense fallback={NAV_GROUPS.flatMap((g) => g.items).map((item) => <AdminNavLink key={item.href} item={item} active={false} />)}>
            <AdminNav role={me.data?.role} />
          </Suspense>
        </nav>
        <div className="mt-auto hidden lg:block">
          <SidebarFooter
            prefs={<ThemeSwitch tone="nav" />}
            name={me.data?.full_name ?? ""}
            role={me.data ? labels.platformRole(me.data.role) : ""}
            accountHref="/admin/account"
            accountLabel={t("myAccount")}
            onLogout={logout}
            logoutLabel={t("logOut")}
          />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-6">{children}</main>
    </div>
  );
}
