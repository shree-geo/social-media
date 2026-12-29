import { Loader2, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

import { cx } from "@/lib/cx";

/** One `primary` per screen, for the next step. `secondary` for other actions,
 *  `quiet` (text only) inside panels. Coral is never a button color.
 *  Website only: `outline` beside a primary, `onBand` and `onBandOutline` on the brick band. */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "ghost" | "danger" | "outline" | "onBand" | "onBandOutline";

/** `md` is the default (40px), `sm` for dense rows (32px). `touch` (44px) is for the
 *  main action on a phone, such as a bottom bar or the chat composer. `site` (56px) is for the
 *  website and log in pages: full width on a phone. */
export type ButtonSize = "sm" | "md" | "touch" | "site";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken disabled:opacity-50",
  quiet: "text-primary hover:bg-primary-soft disabled:opacity-50",
  ghost: "text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-50",
  danger: "bg-danger text-on-danger hover:opacity-90 disabled:opacity-50",
  outline: "border border-accent-ink bg-site text-accent-ink hover:bg-site-quiet disabled:opacity-50",
  onBand: "bg-on-band text-band hover:bg-on-band-soft focus-visible:outline-on-band disabled:opacity-50",
  onBandOutline: "border border-band-line text-on-band hover:bg-band-hover focus-visible:outline-on-band disabled:opacity-50",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-8 rounded-control px-2.5 text-sm font-medium whitespace-nowrap",
  md: "min-h-10 rounded-control px-3.5 text-sm font-medium whitespace-nowrap",
  touch: "min-h-11 rounded-control px-4 text-base font-medium whitespace-nowrap",
  site: "min-h-site-control w-full rounded-site-control px-6 text-center text-site-body leading-tight font-semibold site-phone:w-auto site-phone:min-w-site-button",
};

/** Button look for anything that has to be a link (`<Link className={buttonClass()}>`). */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return cx(
    "inline-flex items-center justify-center gap-1.5 transition-colors disabled:cursor-not-allowed",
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
  variant?: "primary" | "secondary" | "quiet" | "ghost";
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

/** The website's form choice: a real checkbox or radio button in a box. Put several in a `ChoiceGroup`. */
export function ChoiceChip({ type, children, ...props }: Omit<ComponentProps<"input">, "type" | "className"> & { type: "checkbox" | "radio" }) {
  return (
    <label className="inline-flex min-h-11.5 cursor-pointer items-center gap-2.5 rounded-site-control border border-line-strong bg-site px-3.5 text-site-small text-ink transition-colors hover:bg-site-quiet has-checked:border-accent-ink has-checked:bg-site-quiet has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
      <input type={type} className="size-5 shrink-0 accent-(--sc-accent-ink) outline-none" {...props} />
      {children}
    </label>
  );
}
