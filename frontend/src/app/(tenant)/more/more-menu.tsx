"use client";

import { ChevronRight, LogOut, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { BrandMark } from "@/components/atoms/brand-mark";
import { LanguageSwitch } from "@/components/molecules/language-switch";
import { PageHeader } from "@/components/molecules/panel";
import { ThemeSwitch, useThemeLabels } from "@/components/molecules/theme-switch";
import { NAV, splitPhoneNav, useMe, useNavLabel, useRoleName } from "@/components/tenant-shell";
import { brand } from "@/config/brand";
import { routes } from "@/config/routes";
import { api } from "@/lib/api";

/** Phone-only: the business and your account, sections that don't fit in the tab bar, and log out. */
export function MoreMenu() {
  const me = useMe();
  const router = useRouter();
  const tNav = useTranslations("Nav");
  const tCommon = useTranslations("Common");
  const navLabel = useNavLabel();
  const roleName = useRoleName();
  const themeLabels = useThemeLabels();
  const allowed = new Set(me.data?.permissions ?? []);
  const items = splitPhoneNav(NAV.filter((item) => item.permission === null || allowed.has(item.permission))).more;

  async function logout() {
    await api("tenant", "POST", "/api/v1/auth/logout").catch(() => undefined);
    router.replace(routes.login);
  }

  return (
    <main className="mx-auto grid w-full max-w-xl gap-5 px-4 py-6">
      <PageHeader title={tNav("more")} />
      <section className="flex items-center gap-3 rounded-panel bg-nav px-4 py-4 text-nav-ink">
        <BrandMark className="size-10 shrink-0" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{me.data?.business_name ?? "\u00a0"}</p>
          <p className="truncate text-sm text-nav-ink-muted">
            {me.data ? `${me.data.full_name}, ${roleName(me.data.roles)}` : "\u00a0"}
          </p>
        </div>
      </section>
      {items.length > 0 && (
        <ul className="overflow-hidden rounded-panel border border-line bg-surface">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href} className="border-b border-line last:border-b-0">
                <Link href={item.href} className="flex items-center gap-3 px-4 py-4 text-ink hover:bg-sunken/70">
                  <Icon className="size-5 text-primary" aria-hidden />
                  <span className="flex-1">{navLabel(item)}</span>
                  <ChevronRight className="size-5 text-ink-subtle" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/account" className="flex items-center gap-3 rounded-panel border border-line bg-surface px-4 py-4 text-ink hover:bg-sunken/70">
        <UserRound className="size-5 text-primary" aria-hidden />
        <span className="flex-1">{tCommon("myAccount")}</span>
        <ChevronRight className="size-5 text-ink-subtle" aria-hidden />
      </Link>
      <div className="flex items-center justify-between gap-3 rounded-panel border border-line bg-surface px-4 py-3 text-ink">
        <span className="flex-1">{tCommon("theme")}</span>
        <ThemeSwitch labels={themeLabels} />
      </div>
      <div className="flex items-center justify-between gap-3 rounded-panel border border-line bg-surface px-4 py-3 text-ink">
        <span className="flex-1">{tCommon("language")}</span>
        <LanguageSwitch />
      </div>
      <button
        type="button"
        onClick={logout}
        className="flex items-center gap-3 rounded-panel border border-line bg-surface px-4 py-4 text-left text-ink hover:bg-sunken/70"
      >
        <LogOut className="size-5 text-ink-muted" aria-hidden />
        <span className="flex-1">{tCommon("logOut")}</span>
      </button>
      <p className="text-center text-xs text-ink-subtle">{brand.name}</p>
    </main>
  );
}
