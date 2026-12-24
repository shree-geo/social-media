"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { SecurityPanel } from "@/components/security-panel";
import { useMe, useRoleName } from "@/components/tenant-shell";
import { ApiError, api } from "@/lib/api";

function VerifyEmail({ email }: { email: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resend = useMutation({
    mutationFn: () => api<{ sent: boolean }>("tenant", "POST", "/api/v1/auth/resend-verification"),
    onSuccess: () => {
      setError(null);
      setMessage(`We sent a link to ${email}. It works once, for 3 days. Check your spam folder too.`);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Can't reach the server. Try again."),
  });
  return (
    <Alert tone="warning" title="Confirm your email address">
      {message ?? `We haven't confirmed that ${email} is yours yet. We use it to send password reset links and renewal reminders.`}
      {error && <span className="mt-1 block text-danger">{error}</span>}
      {!message && (
        <span className="mt-3 block">
          <Button type="button" size="sm" variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()}>
            Send me the link
          </Button>
        </span>
      )}
    </Alert>
  );
}

export function AccountView() {
  const me = useMe();
  const roleName = useRoleName();
  const user = me.data;
  return (
    <PageFrame width="form" className="grid gap-5">
      <PageHeader title="My account" description="Your login and how to keep it safe." />
      {user && !user.email_verified && <VerifyEmail email={user.email} />}
      <Panel title="Login">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-muted">Name</dt>
          <dd className="text-ink">{user?.full_name ?? "\u00a0"}</dd>
          <dt className="text-ink-muted">Email</dt>
          <dd className="text-ink">
            {user?.email ?? "\u00a0"}
            {user?.email_verified && <span className="ml-2 text-xs text-success">Confirmed</span>}
          </dd>
          <dt className="text-ink-muted">Role</dt>
          <dd className="text-ink">{user ? roleName(user.roles) : "\u00a0"}</dd>
        </dl>
        <p className="mt-4 text-sm">
          <Link href="/change-password" className="font-medium text-primary hover:underline">
            Change my password
          </Link>
        </p>
      </Panel>
      <SecurityPanel realm="tenant" />
    </PageFrame>
  );
}
