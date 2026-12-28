import { AlertCircle, RotateCw, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Button, buttonClass } from "@/components/atoms/button";

/** Full-area message for a failed or missing page: what happened, then what to do next. */
export function ErrorPanel({
  icon: Icon = AlertCircle,
  title,
  children,
  onRetry,
  links = [],
  reference,
  retryLabel = "Try again",
  referenceLabel = "Reference",
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
  links?: { href: string; label: string }[];
  /** Short code support can look up in the server log. */
  reference?: string;
  /** Words for the buttons and code; pages inside the language scope pass them translated. */
  retryLabel?: string;
  referenceLabel?: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-16 text-center" role="alert">
      <span className="mb-4 grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
        <Icon className="size-6" aria-hidden />
      </span>
      <h1 className="text-xl font-semibold text-ink">{title}</h1>
      {children && <div className="mt-1.5 text-ink-muted">{children}</div>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {onRetry && (
          <Button icon={RotateCw} onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
        {links.map((link, index) => (
          <Link key={link.href} href={link.href} className={buttonClass(onRetry || index > 0 ? "secondary" : "primary")}>
            {link.label}
          </Link>
        ))}
      </div>
      {reference && <p className="mt-6 text-xs text-ink-subtle">{referenceLabel}: {reference}</p>}
    </div>
  );
}
