import { Loader2, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

import { cx } from "@/lib/cx";

/** One `primary` per screen, for the next step. `secondary` for other actions,
 *  `quiet` (text only) inside panels. Coral is never a button color. */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "ghost" | "danger";

/** `md` is the default (40px), `sm` for dense rows (32px). `touch` (44px) is for the
 *  main action on a phone, such as a bottom bar or the chat composer. */
export type ButtonSize = "sm" | "md" | "touch";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken disabled:opacity-50",
  quiet: "text-primary hover:bg-primary-soft disabled:opacity-50",
  ghost: "text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-50",
  danger: "bg-danger text-on-danger hover:opacity-90 disabled:opacity-50",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-8 px-2.5 text-sm",
  md: "min-h-10 px-3.5 text-sm",
  touch: "min-h-11 px-4 text-base",
};

/** Button look for anything that has to be a link (`<Link className={buttonClass()}>`). */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return cx(
    "inline-flex items-center justify-center gap-1.5 rounded-control font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed",
    SIZE[size],
    VARIANT[variant],
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  className,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  loading?: boolean;
}) {
  return (
    <button className={cx(buttonClass(variant, size), className)} disabled={loading || disabled} {...props}>
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4" aria-hidden />}
      {children}
    </button>
  );
}

/** Icon-only button. `label` is required: it is the accessible name and the tooltip. */
export function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> & {
  icon: LucideIcon;
  label: string;
  variant?: Exclude<ButtonVariant, "primary" | "danger"> | "primary";
  size?: "sm" | "md" | "touch";
}) {
  const box = size === "sm" ? "size-8" : size === "touch" ? "size-11" : "size-9";
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx("inline-grid shrink-0 place-items-center rounded-control transition-colors disabled:cursor-not-allowed", box, VARIANT[variant], className)}
      {...props}
    >
      <Icon className={size === "touch" ? "size-5" : "size-4"} aria-hidden />
    </button>
  );
}

/** Toggle pill for filters and choices. Announces its state with `aria-pressed`. */
export function Chip({
  selected,
  className,
  type = "button",
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> & { selected: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        selected ? "border-primary bg-primary-soft text-primary" : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
