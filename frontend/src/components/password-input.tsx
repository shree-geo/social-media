"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { describedBy, FieldShell, SITE_FIELD_ROW, SITE_FIELD_ROW_INPUT, type FieldSize } from "@/components/molecules/form-fields";
import { cx } from "@/lib/cx";

/** Password field with a show/hide toggle (typing temporary passwords on a phone is error-prone). */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { label: string; error?: string; hint?: string; size?: FieldSize }
>(function PasswordInput({ label, error, hint, size = "md", ...props }, ref) {
  const t = useTranslations("States");
  const [visible, setVisible] = useState(false);
  const id = props.id ?? props.name ?? label;
  const site = size === "site";
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} size={size} errorIcon={false}>
      <div className={site ? SITE_FIELD_ROW : "relative"}>
        <input
          ref={ref}
          id={id}
          type={visible ? "text" : "password"}
          className={
            site
              ? cx(SITE_FIELD_ROW_INPUT, "pl-3.5")
              : cx(
                  "w-full rounded-control border border-line-strong bg-surface py-2.5 pr-12 pl-3 text-base text-ink transition-colors hover:border-ink-subtle focus:border-primary focus:ring-2 focus:ring-primary/25 focus:outline-none",
                  error && "border-danger",
                )
          }
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className={
            site
              ? "mr-0.5 min-h-11 shrink-0 rounded-site-control px-3 text-site-small font-medium text-focus"
              : "absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-control text-ink-subtle hover:text-ink"
          }
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
        >
          {site ? visible ? t("hide") : t("show") : visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
    </FieldShell>
  );
});
