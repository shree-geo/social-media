"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { SecurityPanel } from "@/components/security-panel";
import { useMe, useRoleName } from "@/components/tenant-shell";
import { routes } from "@/config/routes";
import { ApiError, api } from "@/lib/api";

function VerifyEmail({ email }: { email: string }) {
  const t = useTranslations("Account");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resend = useMutation({
    mutationFn: () => api<{ sent: boolean }>("tenant", "POST", "/api/v1/auth/resend-verification"),
    onSuccess: () => {
      setError(null);
      setMessage(t("sent", { email }));
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t("offline")),
  });
  return (
    <Alert tone="warning" title={t("verifyTitle")}>
      {message ?? t("unconfirmed", { email })}
      {error && <span className="mt-1 block text-danger">{error}</span>}
      {!message && (
        <span className="mt-3 block">
          <Button type="button" size="sm" variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()}>
            {t("sendLink")}
          </Button>
        </span>
      )}
    </Alert>
  );
}

export function AccountView() {
  const t = useTranslations("Account");
  const me = useMe();
  const roleName = useRoleName();
  const user = me.data;
  return (
    <PageFrame width="full" className="grid gap-5">
      <PageHeader title={t("title")} description={t("description")} />
      {user && !user.email_verified && <VerifyEmail email={user.email} />}
      <Panel title={t("login")}>
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-muted">{t("name")}</dt>
          <dd className="text-ink">{user?.full_name ?? "\u00a0"}</dd>
          <dt className="text-ink-muted">{t("email")}</dt>
          <dd className="text-ink">
            {user?.email ?? "\u00a0"}
            {user?.email_verified && <span className="ml-2 text-xs text-success">{t("confirmed")}</span>}
          </dd>
          <dt className="text-ink-muted">{t("role")}</dt>
          <dd className="text-ink">{user ? roleName(user.roles) : "\u00a0"}</dd>
        </dl>
        <p className="mt-4 text-sm">
          <Link href={routes.changePassword} className="font-medium text-primary hover:underline">
            {t("changePassword")}
          </Link>
        </p>
      </Panel>
      <SecurityPanel realm="tenant" />
    </PageFrame>
  );
}
