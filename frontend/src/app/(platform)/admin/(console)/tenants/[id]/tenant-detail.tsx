"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CalendarPlus, CircleCheck, KeyRound, Pencil, Repeat, Wallet, XCircle } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { SubscriptionPill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { LoginCard } from "@/components/login-card";
import { Alert } from "@/components/molecules/alert";
import { Breadcrumbs } from "@/components/molecules/breadcrumbs";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useToast } from "@/components/toast";
import { daysText, describeEvent, errorText, money, showDay } from "@/lib/admin-subscription";
import { api, type LoginDetails } from "@/lib/api";
import { adDateTime, adDay } from "@/lib/dates";
import { CYCLE_LABEL, SUBSCRIPTION_PAYMENT_METHODS, type TenantDetail } from "@/lib/platform";

import { BusinessDialog, PlanDialog, StatusDialog } from "./_components/account-dialogs";
import { ExpiryDialog, RenewDialog } from "./_components/billing-dialogs";
import { Item, StatusAdvice } from "./_components/detail-parts";

type Dialog = "renew" | "plan" | "expiry" | "suspend" | "cancel" | "business" | null;

export function TenantDetailView() {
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
    toast({ title: message, description: "The business sees the change the next time their app loads." });
    void queryClient.invalidateQueries({ queryKey: ["platform-tenant", id] });
    void queryClient.invalidateQueries({ queryKey: ["platform-tenants"] });
  };

  const reactivate = useMutation({
    mutationFn: (subscriptionId: string) =>
      api("platform", "POST", `/api/v1/platform/subscriptions/${subscriptionId}/status`, { action: "reactivate" }),
    onSuccess: () => done("Subscription reactivated."),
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
      <PageFrame as="div" width="default">
        <Breadcrumbs items={[{ label: "Businesses", href: "/admin/tenants" }]} />
        <Alert tone="error">{errorText(tenant.error)}</Alert>
      </PageFrame>
    );

  const t = tenant.data;
  const sub = t.subscription;
  const status = sub?.effective_status ?? null;

  return (
    <PageFrame as="div" width="default">
      <PageHeader
        breadcrumbs={[{ label: "Businesses", href: "/admin/tenants" }, { label: t.business_name }]}
        title={t.business_name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <SubscriptionPill status={status} />
            {sub && (
              <span className="text-sm">
                {sub.plan_name} · {CYCLE_LABEL[sub.billing_cycle]?.toLowerCase() ?? sub.billing_cycle} · {daysText(sub.days_remaining)}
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
            title="Subscription"
            actions={
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" icon={Wallet} onClick={() => setDialog("renew")}>
                  Record payment
                </Button>
                <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={() => setDialog("expiry")}>
                  Extend
                </Button>
                <Button size="sm" variant="secondary" icon={Repeat} onClick={() => setDialog("plan")}>
                  Change package
                </Button>
              </div>
            }
          >
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <Item term="Package">{sub.plan_name}</Item>
              <Item term="Pays">{CYCLE_LABEL[sub.billing_cycle] ?? sub.billing_cycle}</Item>
              <Item term="Price">
                {money(sub.price_amount, sub.currency)}
                {Number(sub.discount_amount) > 0 && <span className="text-ink-muted"> − {money(sub.discount_amount, sub.currency)} discount</span>}
              </Item>
              <Item term="Started">{showDay(sub.start_date)}</Item>
              <Item term={sub.status === "TRIAL" ? "Trial ends" : "Paid until"}>
                {showDay(sub.expiry_date)} <span className="text-ink-muted">({daysText(sub.days_remaining)})</span>
              </Item>
              <Item term="Grace period">{sub.grace_period_days} days after expiry</Item>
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
                  Reactivate
                </Button>
              ) : (
                <Button size="sm" variant="ghost" icon={Ban} onClick={() => setDialog("suspend")}>
                  Suspend
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={XCircle} onClick={() => setDialog("cancel")}>
                Cancel subscription
              </Button>
            </div>
          </Panel>
        ) : (
          <Alert tone="warning" title="No current subscription">
            This business has no active or past-due subscription (it may have been cancelled), so it can&apos;t use the app.
          </Alert>
        )}

        {ownerLogin && <LoginCard name={t.owner?.full_name ?? "the owner"} login={ownerLogin} onClose={() => setOwnerLogin(null)} />}
        {resetOwner.isError && <Alert tone="error">{errorText(resetOwner.error)}</Alert>}

        <Panel
          title="Business details"
          actions={
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setDialog("business")}>
              Edit
            </Button>
          }
        >
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <Item term="Business name">{t.business_name}</Item>
            <Item term="Registered name">{t.legal_name || "—"}</Item>
            <Item term="PAN / VAT number">{t.tax_number || "—"}</Item>
            <Item term="Phone">{t.phone || "—"}</Item>
            <Item term="Email">{t.email || "—"}</Item>
            <Item term="VAT registered">{t.vat_registered ? "Yes" : "No"}</Item>
            <Item term="Owner">
              {t.owner ? (
                <>
                  {t.owner.full_name}
                  <span className="block text-sm text-ink-muted">{t.owner.email}</span>
                  {t.owner.phone && <span className="block text-sm text-ink-muted">{t.owner.phone}</span>}
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    {confirmReset ? (
                      <>
                        <span className="text-sm text-ink-muted">Their old password stops working.</span>
                        <Button size="sm" variant="danger" loading={resetOwner.isPending} onClick={() => resetOwner.mutate()}>
                          Yes, reset
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setConfirmReset(true)}>
                        Reset login
                      </Button>
                    )}
                  </span>
                </>
              ) : (
                "—"
              )}
            </Item>
            <Item term="Joined">{adDay(t.created_at)}</Item>
          </dl>
        </Panel>

        <Panel title="Payments">
          {t.payments.length === 0 ? (
            <p className="text-ink-muted">No payments recorded yet.</p>
          ) : (
            <div role="region" aria-label="Payments" tabIndex={0} className="-mx-5 overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary">
              <Table variant="plain" minWidth={620}>
                <Thead className="border-b border-line">
                  <Tr>
                    <Th className="px-5 py-2">Receipt</Th>
                    <Th className="px-5 py-2">Paid on</Th>
                    <Th className="px-5 py-2">Method</Th>
                    <Th className="px-5 py-2">Covers</Th>
                    <Th align="right" className="px-5 py-2">Amount</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {t.payments.map((p) => (
                    <Tr key={p.id}>
                      <Td numeric className="px-5 py-2.5 text-ink">
                        {p.receipt_number}
                        {p.voided_at && <span className="ml-2 text-danger">void</span>}
                      </Td>
                      <Td className="px-5 py-2.5 text-ink-muted">{adDay(p.paid_at)}</Td>
                      <Td className="px-5 py-2.5 text-ink-muted">
                        {SUBSCRIPTION_PAYMENT_METHODS.find(([k]) => k === p.payment_method)?.[1] ?? p.payment_method}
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

        {t.history.length > 0 && (
          <Panel title="History">
            <ol className="space-y-3">
              {t.history.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                  <span className="text-ink">
                    {describeEvent(h)}
                    {h.reason && <span className="text-ink-muted"> — {h.reason}</span>}
                  </span>
                  <span className="text-sm text-ink-subtle">
                    {adDateTime(h.created_at)}
                    {h.actor_type === "system" && " · automatic"}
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
      {dialog === "business" && <BusinessDialog tenant={t} onClose={() => setDialog(null)} onDone={done} />}
    </PageFrame>
  );
}

