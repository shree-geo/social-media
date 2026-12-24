"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { PageHeader, Panel } from "@/components/molecules/panel";
import { SecurityPanel } from "@/components/security-panel";
import { api, type PlatformMe } from "@/lib/api";

export function AdminAccountView() {
  const me = useQuery({ queryKey: ["platform-me"], queryFn: () => api<PlatformMe>("platform", "GET", "/api/v1/platform/auth/me") });
  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <PageHeader title="My account" description="Your admin login and how to keep it safe." />
      <Panel title="Login">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-muted">Name</dt>
          <dd className="text-ink">{me.data?.full_name ?? "\u00a0"}</dd>
          <dt className="text-ink-muted">Email</dt>
          <dd className="text-ink">{me.data?.email ?? "\u00a0"}</dd>
        </dl>
        <p className="mt-4 text-sm">
          <Link href="/admin/change-password" className="font-medium text-primary hover:underline">
            Change my password
          </Link>
        </p>
      </Panel>
      <SecurityPanel realm="platform" />
    </div>
  );
}
