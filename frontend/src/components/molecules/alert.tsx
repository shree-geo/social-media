import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

const ALERT_STYLES = {
  error: { box: "border-danger/30 bg-danger-soft text-danger", icon: AlertCircle },
  warning: { box: "border-attention/40 bg-attention-soft text-attention-ink", icon: AlertCircle },
  info: { box: "border-primary/20 bg-primary-soft text-primary", icon: Info },
  success: { box: "border-success/30 bg-success-soft text-success", icon: CheckCircle2 },
} as const;

export function Alert({
  tone = "error",
  size = "md",
  title,
  children,
}: {
  tone?: keyof typeof ALERT_STYLES;
  /** `site` is the website and log in pages: 16px text, and the parent sets the space around it. */
  size?: "md" | "site";
  title?: string;
  children?: ReactNode;
}) {
  const { box, icon: Icon } = ALERT_STYLES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex gap-3 border px-4", size === "site" ? "rounded-site-control py-3.5" : "mb-5 rounded-control py-3", box)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className={cx("min-w-0", size === "site" ? "text-site-small" : "text-sm")}>
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
      </div>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  return message ? <Alert tone="error">{message}</Alert> : null;
}
