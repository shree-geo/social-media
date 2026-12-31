"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CalendarPlus, CircleCheck, KeyRound, Pencil, Repeat, Wallet, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { SubscriptionPill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { LoginCard } from "@/components/login-card";
import { Alert } from "@/components/molecules/alert";
import { DetailItem } from "@/components/molecules/detail-item";
import { Breadcrumbs } from "@/components/molecules/breadcrumbs";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useToast } from "@/components/toast";
import { useAdminText } from "@/hooks/use-admin-text";
import { useDates } from "@/hooks/use-dates";
import { useLabels } from "@/hooks/use-labels";
import { money } from "@/lib/admin-subscription";
import { api, type LoginDetails } from "@/lib/api";
import type { TenantDetail } from "@/lib/platform";

import { BusinessDialog, PlanDialog, StatusDialog } from "./_components/account-dialogs";
import { ExpiryDialog, RenewDialog } from "./_components/billing-dialogs";
import { StatusAdvice } from "./_components/detail-parts";

type Dialog = "renew" | "plan" | "expiry" | "suspend" | "cancel" | "business" | null;

export function TenantDetailView() {
  const t = useTranslations("AdminBusiness");
  const labels = useLabels();
  const d = useDates();
  const { day: showDay, errorText, daysText, describeEvent } = useAdminText();
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const toast = useToast();
  const tenant = useQuery({
    queryKey: ["platform-tenant", id],
    queryFn: () => api<TenantDetail>("platform", "GET", `/api/v1/platform/tenants/${id}`),
  });

  const done = (message: string) => {
    setDialog(null);
    toast({ title: message, description: t("seesChange") });
    void queryClient.invalidateQueries({ queryKey: ["platform-tenant", id] });
    void queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
  };

  const reactivate = useMutation({
    mutationFn: (subscriptionId: string) =>
      api("platform", "POST", `/api/v1/platform/subscriptions/${subscriptionId}/status`, { action: "reactivate" }),
    onSuccess: () => done(t("reactivated")),
  });

  const [ownerLogin, setOwnerLogin] = useState<LoginDetails | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const resetOwner = useMutation({
    mutationFn: () => api<LoginDetails>("platform", "POST", `/api/v1/platform/tenants/${id}/owner/reset-login`),
    onSuccess: (login) => {
      setConfirmReset(false);
      setOwnerLogin(login);
    },
  });

  if (tenant.isPending) return <Spinner />;
  if (tenant.isError || !tenant.data)
    return (
      <PageFrame as="div" width="full">
        <Breadcrumbs items={[{ label: t("businesses"), href: "/admin/tenants" }]} />
        <Alert tone="error">{errorText(tenant.error)}</Alert>
      </PageFrame>
    );

  const biz = tenant.data;
  const sub = biz.subscription;
  const status = sub?.effective_status ?? null;

  return (
    <PageFrame as="div" width="full">
      <PageHeader
        breadcrumbs={[{ label: t("businesses"), href: "/admin/tenants" }, { label: biz.business_name }]}
        title={biz.business_name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <SubscriptionPill status={status} />
            {sub && (
              <span className="text-sm">
                {sub.plan_name} · {labels.billingCycle(sub.billing_cycle)} · {daysText(sub.days_remaining)}
              </span>
            )}
          </span>
        }
      />

      {reactivate.isError && <Alert tone="error">{errorText(reactivate.error)}</Alert>}
      {sub && <StatusAdvice sub={sub} />}

      <div className="grid gap-6">
        {sub ? (
          <Panel
            title={t("subscription")}
            actions={
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" icon={Wallet} onClick={() => setDialog("renew")}>
                  {t("recordPayment")}
                </Button>
                <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={() => setDialog("expiry")}>
                  {t("extend")}
                </Button>
                <Button size="sm" variant="secondary" icon={Repeat} onClick={() => setDialog("plan")}>
                  {t("changePackage")}
                </Button>
              </div>
            }
          >
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem term={t("package")}>{sub.plan_name}</DetailItem>
              <DetailItem term={t("pays")}>{labels.billingCycle(sub.billing_cycle)}</DetailItem>
              <DetailItem term={t("price")}>
                {money(sub.price_amount, sub.currency)}
                {Number(sub.discount_amount) > 0 && <span className="text-ink-muted">{t("discountOff", { amount: money(sub.discount_amount, sub.currency) })}</span>}
              </DetailItem>
              <DetailItem term={t("started")}>{showDay(sub.start_date)}</DetailItem>
              <DetailItem term={sub.status === "TRIAL" ? t("trialEnds") : t("paidUntil")}>
                {showDay(sub.expiry_date)} <span className="text-ink-muted">({daysText(sub.days_remaining)})</span>
              </DetailItem>
              <DetailItem term={t("gracePeriod")}>{t("graceAfter", { count: sub.grace_period_days })}</DetailItem>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              {sub.status === "SUSPENDED" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={CircleCheck}
                  loading={reactivate.isPending}
                  onClick={() => reactivate.mutate(sub.id)}
                >
                  {t("reactivate")}
                </Button>
              ) : (
                <Button size="sm" variant="ghost" icon={Ban} onClick={() => setDialog("suspend")}>
                  {t("suspend")}
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={XCircle} onClick={() => setDialog("cancel")}>
                {t("cancelSub")}
              </Button>
            </div>
          </Panel>
        ) : (
          <Alert tone="warning" title={t("noSub")}>
            {t("noSubBody")}
          </Alert>
        )}

        {ownerLogin && <LoginCard name={biz.owner?.full_name ?? t("theOwner")} login={ownerLogin} onClose={() => setOwnerLogin(null)} />}
        {resetOwner.isError && <Alert tone="error">{errorText(resetOwner.error)}</Alert>}

        <Panel
          title={t("businessDetails")}
          actions={
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setDialog("business")}>
              {t("edit")}
            </Button>
          }
        >
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailItem term={t("businessName")}>{biz.business_name}</DetailItem>
            <DetailItem term={t("registeredName")}>{biz.legal_name || "—"}</DetailItem>
            <DetailItem term={t("taxNumber")}>{biz.tax_number || "—"}</DetailItem>
            <DetailItem term={t("phone")}>{biz.phone || "—"}</DetailItem>
            <DetailItem term={t("email")}>{biz.email || "—"}</DetailItem>
            <DetailItem term={t("vatRegistered")}>{biz.vat_registered ? t("yes") : t("no")}</DetailItem>
            <DetailItem term={t("owner")}>
              {biz.owner ? (
                <>
                  {biz.owner.full_name}
                  <span className="block text-sm text-ink-muted">{biz.owner.email}</span>
                  {biz.owner.phone && <span className="block text-sm text-ink-muted">{biz.owner.phone}</span>}
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    {confirmReset ? (
                      <>
                        <span className="text-sm text-ink-muted">{t("oldPasswordStops")}</span>
                        <Button size="sm" variant="danger" loading={resetOwner.isPending} onClick={() => resetOwner.mutate()}>
                          {t("yesReset")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                          {t("cancel")}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setConfirmReset(true)}>
                        {t("resetLogin")}
                      </Button>
                    )}
                  </span>
                </>
              ) : (
                "—"
              )}
            </DetailItem>
            <DetailItem term={t("joined")}>{d.adDay(biz.created_at)}</DetailItem>
          </dl>
        </Panel>

        <Panel title={t("payments")}>
          {biz.payments.length === 0 ? (
            <p className="text-ink-muted">{t("noPayments")}</p>
          ) : (
            <div role="region" aria-label={t("payments")} tabIndex={0} className="-mx-5 overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
              <Table variant="plain" minWidth={620}>
                <Thead className="border-b border-line">
                  <Tr>
                    <Th className="px-5 py-2">{t("colReceipt")}</Th>
                    <Th className="px-5 py-2">{t("colPaidOn")}</Th>
                    <Th className="px-5 py-2">{t("colMethod")}</Th>
                    <Th className="px-5 py-2">{t("colCovers")}</Th>
                    <Th align="right" className="px-5 py-2">{t("colAmount")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {biz.payments.map((p) => (
                    <Tr key={p.id}>
                      <Td numeric className="px-5 py-2.5 text-ink">
                        {p.receipt_number}
                        {p.voided_at && <span className="ml-2 text-danger">{t("void")}</span>}
                      </Td>
                      <Td className="px-5 py-2.5 text-ink-muted">{d.adDay(p.paid_at)}</Td>
                      <Td className="px-5 py-2.5 text-ink-muted">
                        {t.has(`method_${p.payment_method}`) ? t(`method_${p.payment_method}`) : p.payment_method}
                        {p.transaction_reference && <span className="block text-xs">{p.transaction_reference}</span>}
                      </Td>
                      <Td className="px-5 py-2.5 text-ink-muted">
                        {showDay(p.period_start)} – {showDay(p.period_end)}
                      </Td>
                      <Td align="right" numeric className="px-5 py-2.5 font-medium text-ink">{money(p.amount, p.currency)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </div>
          )}
        </Panel>

        {biz.history.length > 0 && (
          <Panel title={t("history")}>
            <ol className="space-y-3">
              {biz.history.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <span className="text-ink">
                    {describeEvent(h)}
                    {h.reason && <span className="text-ink-muted"> — {h.reason}</span>}
                  </span>
                  <span className="text-sm text-ink-subtle">
                    {d.adDateTime(h.created_at)}
                    {h.actor_type === "system" && ` · ${t("automatic")}`}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        )}
      </div>

      {dialog === "renew" && sub && <RenewDialog sub={sub} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "expiry" && sub && <ExpiryDialog sub={sub} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "plan" && sub && <PlanDialog sub={sub} onClose={() => setDialog(null)} onDone={done} />}
      {(dialog === "suspend" || dialog === "cancel") && sub && (
        <StatusDialog action={dialog} sub={sub} onClose={() => setDialog(null)} onDone={done} />
      )}
      {dialog === "business" && <BusinessDialog tenant={biz} onClose={() => setDialog(null)} onDone={done} />}
    </PageFrame>
  );
}

