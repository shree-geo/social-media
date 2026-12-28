"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, LayoutDashboard, LogOut, Mail, MailWarning, Package, Settings, UserRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";

import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitch } from "@/components/molecules/theme-switch";
import { brand } from "@/config/brand";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api, type PlatformMe } from "@/lib/api";
import { cx } from "@/lib/cx";

type AdminNavItem = { href: string; label: "overview" | "businesses" | "packages" | "failedIncoming" | "emails" | "settings" | "myAccount"; icon: LucideIcon; exact: boolean; hideFor?: string };

/** Grouped like the business app's sidebar. Headings show from `lg` up; on a phone the items scroll as one row. */
const NAV_GROUPS: { label: "navPlatform" | "navMonitoring" | "navAccount"; items: AdminNavItem[] }[] = [
  {
    label: "navPlatform",
    items: [
      { href: "/admin/overview", label: "overview", icon: LayoutDashboard, exact: true, hideFor: "PLATFORM_SUPPORT" },
      { href: "/admin/tenants", label: "businesses", icon: Building2, exact: false },
      { href: "/admin/plans", label: "packages", icon: Package, exact: false },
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
  const isActive = (item: AdminNavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));
  return NAV_GROUPS.map((group) => {
    const items = group.items.filter((item) => item.hideFor !== role);
    if (items.length === 0) return null;
    return (
      <div key={group.label} className="contents lg:flex lg:flex-col lg:gap-0.5">
        <p className="hidden px-3 pt-3 pb-1 text-xs font-medium text-admin-nav-ink-muted lg:block">{t(group.label)}</p>
        {items.map((item) => (
          <AdminNavLink key={item.href} item={item} active={isActive(item)} />
        ))}
      </div>
    );
  });
}

function AdminNavLink({ item, active }: { item: AdminNavItem; active: boolean }) {
  const t = useTranslations("Admin");
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex items-center gap-3 rounded-control px-3 py-2.5 transition-colors",
        active ? "bg-admin-nav-active font-semibold text-admin-nav-ink" : "text-admin-nav-ink-muted hover:bg-admin-nav-hover hover:text-admin-nav-ink",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {t(item.label)}
    </Link>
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
      {/* Dark navy sidebar (--sc-admin-nav-bg) so the admin console is never mistaken for a business's app. */}
      <aside className="flex shrink-0 flex-col bg-admin-nav text-admin-nav-ink lg:sticky lg:top-0 lg:h-dvh lg:w-64">
        <div className="flex items-center justify-between gap-3 px-4 py-4 lg:block lg:px-5 lg:pt-6">
          <p className="flex items-center gap-2 font-semibold">
            <BrandMark className="size-8 [--sc-logo-glyph:#ffffff]" /> {/* white parts on the navy sidebar until Step 2b */}
            {brand.name} {t("adminSuffix")}
          </p>
          <div className="flex items-center gap-1 lg:hidden">
            <ThemeSwitch tone="admin" />
            <button onClick={logout} className="grid size-10 place-items-center rounded-control" aria-label={t("logOut")}>
              <LogOut className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <nav aria-label={t("navLabel")} className="flex gap-1 overflow-x-auto px-2 pb-2 lg:mt-4 lg:flex-col lg:pb-0">
          <Suspense fallback={NAV_GROUPS.flatMap((g) => g.items).map((item) => <AdminNavLink key={item.href} item={item} active={false} />)}>
            <AdminNav role={me.data?.role} />
          </Suspense>
        </nav>
        <div className="mt-auto hidden border-t border-admin-nav-line px-5 py-4 lg:block">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs opacity-75">{t("theme")}</span>
            <ThemeSwitch tone="admin" />
          </div>
          <p className="truncate text-sm font-medium">{me.data?.full_name ?? "\u00a0"}</p>
          <p className="truncate text-xs opacity-75">{me.data ? labels.platformRole(me.data.role) : "\u00a0"}</p>
          <button onClick={logout} className="mt-3 inline-flex items-center gap-2 text-sm opacity-80 hover:opacity-100">
            <LogOut className="size-4" aria-hidden />
            {t("logOut")}
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
