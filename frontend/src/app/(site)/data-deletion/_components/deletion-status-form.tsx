"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { describedBy, Field } from "@/components/molecules/form-fields";
import { useHydrated } from "@/hooks/use-hydrated";
import { CODE_EXAMPLE, codeSchema, type DeletionStatus, MAX, sendErrorText } from "@/lib/site-forms";

/** "Check your request": the code we gave, and how far we are. `onCheck` looks it up. */
export function DeletionStatusForm({ onCheck }: { onCheck: (code: string) => Promise<DeletionStatus> }) {
  const t = useTranslations("Site");
  const common = useTranslations("Common");
  const ready = useHydrated(); // pressed earlier, the browser itself would send the form, not our code
  const [status, setStatus] = useState<DeletionStatus | null>(null);
  const [failed, setFailed] = useState<ReturnType<typeof sendErrorText> | null>(null);
  const { register, handleSubmit, formState } = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });
  const { isSubmitting } = formState;
  // The message stands under the whole row, so the button stays beside the field.
  const error = formState.errors.code?.message;

  const check = handleSubmit(
    async ({ code }) => {
      setFailed(null);
      setStatus(null);
      try {
        setStatus(await onCheck(code));
      } catch (e) {
        setFailed(sendErrorText(e));
      }
    },
    () => setStatus(null),
  );

  return (
    <>
      <form method="post" onSubmit={check} noValidate className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-[1_1_220px]">
          <Field
            size="site"
            id="code"
            label={t("check_code")}
            placeholder={CODE_EXAMPLE}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={MAX.short}
            aria-required
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy("code", error)}
            {...register("code")}
          />
        </div>
        <Button type="submit" size="site" variant="outline" disabled={!ready} loading={isSubmitting}>
          {t("check_button")}
        </Button>
      </form>
      {error && (
        <p id="code-error" role="alert" className="mt-1.5 text-site-small leading-snug font-semibold text-danger">
          {t(error)}
        </p>
      )}
      {failed && (
        <div className="mt-4.5">
          <Alert size="site">{common(failed)}</Alert>
        </div>
      )}
      <div role="status">
        {status && (
          <div className="mt-4.5 rounded-site-control bg-site-quiet px-4.5 py-4">
            <p className="font-semibold">{t(`check_${status}`)}</p>
            {status === "working" && <p>{t("check_workingText")}</p>}
          </div>
        )}
      </div>
    </>
  );
}
