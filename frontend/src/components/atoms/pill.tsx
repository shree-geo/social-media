import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

const PILL = {
  neutral: "bg-sunken text-ink-muted",
  primary: "bg-primary-soft text-primary",
  attention: "bg-attention-soft text-attention-ink",
  success: "bg-success-soft text-success",
  danger: "bg-danger-soft text-danger",
} as const;

/** Order, delivery, payment and lead stages: one color per step, shown with a dot. */
const STAGE = {
  new: "bg-stage-new-soft text-stage-new",
  confirmed: "bg-stage-confirmed-soft text-stage-confirmed",
  ready: "bg-stage-ready-soft text-stage-ready",
  out: "bg-stage-out-soft text-stage-out",
  done: "bg-stage-done-soft text-stage-done",
  bad: "bg-stage-bad-soft text-stage-bad",
} as const;

export type StageTone = keyof typeof STAGE;
export type PillTone = keyof typeof PILL | StageTone;

export function Pill({ tone = "neutral", children }: { tone?: PillTone; children: ReactNode }) {
  if (tone in STAGE) {
    return (
      <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", STAGE[tone as StageTone])}>
        <span className="size-1.5 rounded-full bg-current" aria-hidden />
        {children}
      </span>
    );
  }
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", PILL[tone as keyof typeof PILL])}>{children}</span>;
}

const SUBSCRIPTION_TONE: Record<string, keyof typeof PILL> = {
  TRIAL: "primary",
  ACTIVE: "success",
  GRACE: "attention",
  EXPIRED: "danger",
  SUSPENDED: "danger",
  CANCELLED: "neutral",
};

const SUBSCRIPTION_LABEL: Record<string, string> = {
  TRIAL: "Trial",
  ACTIVE: "Active",
  GRACE: "Grace period",
  EXPIRED: "Expired",
  SUSPENDED: "Suspended",
  CANCELLED: "Cancelled",
};

export function SubscriptionPill({ status }: { status: string | null }) {
  if (!status) return <Pill>No subscription</Pill>;
  return <Pill tone={SUBSCRIPTION_TONE[status] ?? "neutral"}>{SUBSCRIPTION_LABEL[status] ?? status}</Pill>;
}

export { cx };
