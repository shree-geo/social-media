import type { ComponentProps } from "react";

import { describedBy, FieldShell, SITE_FIELD_ROW, SITE_FIELD_ROW_INPUT } from "@/components/molecules/form-fields";
import { phonePrefix } from "@/config/site";
import { cx } from "@/lib/cx";

/** Nepali phone number on the website, with the country code already in front. */
export function PhoneField({ label, hint, error, ...props }: Omit<ComponentProps<"input">, "size" | "type" | "className"> & { label: string; hint?: string; error?: string }) {
  const id = props.id ?? props.name ?? label;
  const prefix = `${id}-prefix`;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} size="site">
      <div className={SITE_FIELD_ROW}>
        <span id={prefix} className="pl-3.5 text-ink-muted">
          {phonePrefix}
        </span>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          className={cx(SITE_FIELD_ROW_INPUT, "pr-3.5 pl-2.5")}
          aria-invalid={error ? true : undefined}
          aria-describedby={cx(prefix, describedBy(id, error, hint))}
          {...props}
        />
      </div>
    </FieldShell>
  );
}
