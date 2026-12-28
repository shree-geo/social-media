"use client";

import { useQuery } from "@tanstack/react-query";
import { Package, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { buttonClass } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { useLabels } from "@/hooks/use-labels";
import { api, type PlatformMe } from "@/lib/api";
import { CYCLES, LIMIT_KEYS, type Plan } from "@/lib/platform";
import { formatCount, formatMoney } from "@/lib/sales";

function PlanCard({ plan }: { plan: Plan }) {
  const t = useTranslations("Admin");
  const labels = useLabels();
  const prices = plan.prices.filter((p) => p.is_active).sort((a, b) => CYCLES.indexOf(a.billing_cycle as (typeof CYCLES)[number]) - CYCLES.indexOf(b.billing_cycle as (typeof CYCLES)[number]));
  const limits = LIMIT_KEYS.map((key) => {
    const feature = plan.features.find((f) => f.feature_key === key);
    const value = feature?.enabled && feature.limit_value !== null ? formatCount(feature.limit_value) : t("unlimited");
    return { key, label: labels.planLimit(key), value };
  });
  return (
    <li className="rounded-panel border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-ink">{plan.name}</h2>
        {!plan.is_active && <Pill tone="neutral">{t("notOffered")}</Pill>}
      </div>
      <p className="tabular text-xs text-ink-subtle">{plan.code}</p>
      {plan.description && <p className="mt-2 text-sm text-ink-muted">{plan.description}</p>}
      <dl className="mt-4 grid gap-1.5 text-sm">
        {prices.map((p) => (
          <div key={p.id} className="flex justify-between gap-4">
            <dt className="text-ink-muted">{labels.billingCycle(p.billing_cycle)}</dt>
            <dd className="tabular font-semibold text-ink">{formatMoney(p.amount, p.currency)}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-4 grid gap-1.5 border-t border-line pt-4 text-sm">
        {limits.map((l) => (
          <div key={l.key} className="flex justify-between gap-4">
            <dt className="text-ink-muted">{l.label}</dt>
            <dd className="tabular text-ink">{l.value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

export function PlansList() {
  const t = useTranslations("Admin");
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  const plans = useQuery({ queryKey: ["platform-plans"], queryFn: () => api<Plan[]>("platform", "GET", "/api/v1/platform/plans") });
  const canCreate = me.data?.role === "PLATFORM_SUPER_ADMIN";
  const create = (
    <Link
      href="/admin/plans/new"
      className={buttonClass("primary")}
    >
      <Plus className="size-4" aria-hidden />
      {t("newPackage")}
    </Link>
  );

  return (
    <PageFrame as="div" width="full">
      <PageHeader
        title={t("plTitle")}
        description={t("plDesc")}
        actions={canCreate ? create : undefined}
      />
      {plans.isPending ? null : !plans.data?.length ? (
        <div className="rounded-panel border border-line bg-surface">
          <EmptyState icon={Package} title={t("noPackages")} action={canCreate ? create : undefined}>
            {canCreate ? t("createFirst") : t("needSuper")}
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.data.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </ul>
      )}
    </PageFrame>
  );
}
