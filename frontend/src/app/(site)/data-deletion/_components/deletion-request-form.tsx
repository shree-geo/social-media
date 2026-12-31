"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, ChoiceChip } from "@/components/atoms/button";
import { TrapField } from "@/components/atoms/trap-field";
import { Alert } from "@/components/molecules/alert";
import { ChoiceGroup, Field } from "@/components/molecules/form-fields";
import { useHydrated } from "@/hooks/use-hydrated";
import { focusOnShow } from "@/lib/focus";
import { ASKERS, type DeletionInput, type DeletionRequest, deletionSchema, MAX, sendErrorText } from "@/lib/site-forms";

const SMALL = "text-site-small leading-normal text-ink-muted";

/** Asks us to delete a person's data. `onSubmit` sends it and gives back the code to keep. */
export function DeletionRequestForm({ onSubmit }: { onSubmit: (request: DeletionRequest) => Promise<string> }) {
  const t = useTranslations("Site");
  const common = useTranslations("Common");
  const ready = useHydrated(); // pressed earlier, the browser itself would send the form, not our code
  const [code, setCode] = useState<string | null>(null);
  const [again, setAgain] = useState(false);
  const [failed, setFailed] = useState<ReturnType<typeof sendErrorText> | null>(null);
  const { register, handleSubmit, reset, formState } = useForm<DeletionInput, unknown, DeletionRequest>({
    resolver: zodResolver(deletionSchema),
    defaultValues: { who: null, which: "", contact: "", shop: "", website: "" },
  });
  const { errors, isSubmitting } = formState;
  const names = { customer: t("del_customer"), owner: t("del_owner"), staff: t("del_staff") };

  const send = handleSubmit(async (request) => {
    setFailed(null);
    try {
      setCode(await onSubmit(request));
      reset();
    } catch (error) {
      setFailed(sendErrorText(error));
    }
  });

  if (code) {
    return (
      <div ref={focusOnShow} tabIndex={-1} className="outline-none">
        <p>{t("del_sent")}</p>
        <p className="tabular mt-1 mb-3 text-site-part font-semibold tracking-wider wrap-anywhere">{code}</p>
        <p className={`mb-5 ${SMALL}`}>{t("del_sentText")}</p>
        <Button
          size="site"
          variant="outline"
          onClick={() => {
            setAgain(true);
            setCode(null);
          }}
        >
          {t("del_again")}
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={send} noValidate className="grid gap-5">
      <ChoiceGroup id="who" label={t("del_who")}>
        {ASKERS.map((who) => (
          <ChoiceChip key={who} type="radio" value={who} {...register("who")}>
            {names[who]}
          </ChoiceChip>
        ))}
      </ChoiceGroup>
      <Field size="site" label={t("del_which")} autoComplete="off" maxLength={MAX.short} autoFocus={again} aria-required error={errors.which?.message && t(errors.which.message)} {...register("which")} />
      <Field size="site" label={t("del_contact")} hint={t("del_contactHint")} maxLength={MAX.email} aria-required error={errors.contact?.message && t(errors.contact.message)} {...register("contact")} />
      <Field size="site" label={t("del_shop")} autoComplete="off" maxLength={MAX.short} {...register("shop")} />
      <TrapField {...register("website")} />
      {failed && <Alert size="site">{common(failed)}</Alert>}
      <div>
        <Button type="submit" size="site" disabled={!ready} loading={isSubmitting}>
          {isSubmitting ? common("sending") : t("del_send")}
        </Button>
        <p className={`mt-3.5 ${SMALL}`}>{t("askNote")}</p>
      </div>
    </form>
  );
}
