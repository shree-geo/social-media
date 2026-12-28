"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { SecurityPanel } from "@/components/security-panel";
import { api, type PlatformMe } from "@/lib/api";

export function AdminAccountView() {
  const t = useTranslations("Admin");
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  return (
    <PageFrame as="div" width="full" className="grid gap-5">
      <PageHeader title={t("acTitle")} description={t("acDesc")} />
      <Panel title={t("login")}>
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-muted">{t("name")}</dt>
          <dd className="text-ink">{me.data?.full_name ?? "\u00a0"}</dd>
          <dt className="text-ink-muted">{t("email")}</dt>
          <dd className="text-ink">{me.data?.email ?? "\u00a0"}</dd>
        </dl>
        <p className="mt-4 text-sm">
          <Link href="/admin/change-password" className="font-medium text-primary hover:underline">
            {t("changePassword")}
          </Link>
        </p>
      </Panel>
      <SecurityPanel realm="platform" />
    </PageFrame>
  );
}
