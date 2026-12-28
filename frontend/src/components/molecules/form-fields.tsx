import { AlertCircle, ChevronDown } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cx } from "@/lib/cx";

/** `md` is the app and admin. `site` is the website and log in pages: taller, and the parent sets the space between fields. */
export type FieldSize = "md" | "site";

/** Inputs, selects and buttons share a 40px height so they line up in forms. Text stays 16px (avoids iOS zoom). */
const CONTROL_BASE =
  "w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink placeholder:text-ink-subtle transition-colors hover:border-ink-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-danger";
const CONTROL = cx(CONTROL_BASE, "min-h-10 py-1.5");

const SITE_CONTROL =
  "w-full rounded-site-control border border-line-strong bg-site px-3.5 text-site-body text-ink placeholder:text-ink-muted transition-colors hover:border-ink-muted disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger";

/** A website field with something beside the input, such as "+977" or "Show". The box draws the border and the focus ring. */
export const SITE_FIELD_ROW =
  "flex h-site-control items-center rounded-site-control border border-line-strong bg-site text-site-body text-ink transition-colors hover:border-ink-muted has-disabled:opacity-50 has-aria-invalid:border-danger has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-focus";
export const SITE_FIELD_ROW_INPUT = "h-full w-0 min-w-0 flex-1 rounded-site-control bg-transparent placeholder:text-ink-muted outline-none";

const LABEL: Record<FieldSize, string> = {
  md: "mb-1.5 block text-sm font-medium text-ink",
  site: "mb-1.5 block text-site-small leading-snug font-semibold text-ink",
};
const HINT: Record<FieldSize, string> = {
  md: "mt-1.5 text-sm text-ink-muted",
  site: "mt-1.5 text-site-small leading-snug text-ink-muted",
};
const ERROR: Record<FieldSize, string> = {
  md: "mt-1.5 text-sm text-danger",
  site: "mt-1.5 text-site-small leading-snug font-semibold text-danger",
};

type FieldText = {
  label: string;
  /** Said softly after the label, such as "(if you like)". */
  note?: string;
  hint?: string;
  error?: string;
  size?: FieldSize;
};

function LabelText({ label, note }: { label: string; note?: string }) {
  return (
    <>
      {label}
      {note && <span className="font-normal text-ink-muted"> {note}</span>}
    </>
  );
}

function FieldMessage({ id, hint, error, size, errorIcon }: { id: string; hint?: string; error?: string; size: FieldSize; errorIcon: boolean }) {
  if (error) {
    return (
      <p id={`${id}-error`} className={cx(ERROR[size], errorIcon && "flex items-center gap-1.5")} role="alert">
        {errorIcon && <AlertCircle className="size-4 shrink-0" aria-hidden />}
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}-hint`} className={HINT[size]}>
      {hint}
    </p>
  ) : null;
}

/** Label above, hint or error below. Join the input to it with `describedBy`. */
export function FieldShell({ id, label, note, hint, error, size = "md", errorIcon = size === "md", children }: FieldText & { id: string; errorIcon?: boolean; children: ReactNode }) {
  return (
    <div className={size === "md" ? "mb-5" : undefined}>
      <label htmlFor={id} className={LABEL[size]}>
        <LabelText label={label} note={note} />
      </label>
      {children}
      <FieldMessage id={id} hint={hint} error={error} size={size} errorIcon={errorIcon} />
    </div>
  );
}

export function describedBy(id: string, error?: string, hint?: string): string | undefined {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function Field({ label, note, error, hint, size = "md", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & FieldText) {
  const id = props.id ?? props.name ?? label;
  return (
    <FieldShell id={id} label={label} note={note} hint={hint} error={error} size={size}>
      <input
        id={id}
        className={size === "site" ? cx(SITE_CONTROL, "h-site-control") : CONTROL}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string }) {
  const id = props.id ?? props.name ?? label;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <span className="relative block">
        <select
          id={id}
          className={cx(CONTROL, "appearance-none pr-9")}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
      </span>
    </FieldShell>
  );
}

export function TextArea({ label, note, error, hint, size = "md", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldText) {
  const id = props.id ?? props.name ?? label;
  return (
    <FieldShell id={id} label={label} note={note} hint={hint} error={error} size={size}>
      <textarea
        id={id}
        className={size === "site" ? cx(SITE_CONTROL, "block min-h-37 py-3.5") : cx(CONTROL_BASE, "min-h-24 py-2")}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FieldShell>
  );
}

/** One question with several `ChoiceChip`s (website). Screen readers say the question with each choice. */
export function ChoiceGroup({ id, label, note, hint, error, children }: Omit<FieldText, "size"> & { id: string; children: ReactNode }) {
  return (
    <fieldset aria-describedby={describedBy(id, error, hint)}>
      <legend className={LABEL.site}>
        <LabelText label={label} note={note} />
      </legend>
      <div className="flex flex-wrap gap-2.5">{children}</div>
      <FieldMessage id={id} hint={hint} error={error} size="site" errorIcon={false} />
    </fieldset>
  );
}

export function Checkbox({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="mb-4 flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-4 accent-[var(--sc-primary)]" {...props} />
      <span>
        <span className="block text-base text-ink">{label}</span>
        {hint && <span className="block text-sm text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}
