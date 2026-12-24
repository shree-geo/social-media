"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";

import { Alert } from "@/components/molecules/alert";
import { addDays, showDay } from "@/lib/admin-subscription";
import { type SubscriptionDetail } from "@/lib/platform";

export function BackLink() {
  return (
    <Link href="/admin/tenants" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ArrowLeft className="size-4" aria-hidden />
      Businesses
    </Link>
  );
}

export function Item({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{term}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}

export function StatusAdvice({ sub }: { sub: SubscriptionDetail }) {
  switch (sub.effective_status) {
    case "EXPIRED":
      return (
        <Alert tone="error" title="Expired: the business can only view and export">
          Record their payment to start a new period from today, or extend the expiry date if you are giving them extra time.
        </Alert>
      );
    case "GRACE":
      return (
        <Alert tone="warning" title="In the grace period">
          They can still use everything until {showDay(addDays(sub.expiry_date, sub.grace_period_days))}. Record their payment to renew.
        </Alert>
      );
    case "SUSPENDED":
      return (
        <Alert tone="error" title="Suspended: the business can't use the app">
          A payment alone does not lift a suspension. Reactivate when you are ready.
        </Alert>
      );
    default:
      return null;
  }
}
