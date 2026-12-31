"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, ChoiceChip } from "@/components/atoms/button";
import { TrapField } from "@/components/atoms/trap-field";
import { Alert } from "@/components/molecules/alert";
import { ChoiceGroup, Field, TextArea } from "@/components/molecules/form-fields";
import { PhoneField } from "@/components/molecules/phone-field";
import { routes } from "@/config/routes";
import { useHydrated } from "@/hooks/use-hydrated";
import { focusOnShow } from "@/lib/focus";
import { CHANNELS, type ContactInput, type ContactRequest, contactSchema, MAX, sendErrorText } from "@/lib/site-forms";

/** "Write to us". It does not know where the message goes: `onSubmit` sends it, and fails when it could not. */
export function ContactForm({ onSubmit }: { onSubmit: (request: ContactRequest) => Promise<void> }) {
  const t = useTranslations("Site");
  const common = useTranslations("Common");
  const ready = useHydrated(); // pressed earlier, the browser itself would send the form, not our code
  const [sent, setSent] = useState<"no" | "yes" | "again">("no");
  const [failed, setFailed] = useState<ReturnType<typeof sendErrorText> | null>(null);
  const { register, handleSubmit, reset, formState } = useForm<ContactInput, unknown, ContactRequest>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", phone: "", shop: "", email: "", channels: [], message: "", website: "" },
  });
  const { errors, isSubmitting } = formState;
  const say = (error?: { message?: string }) => error?.message && t(error.message);

  const send = handleSubmit(async (request) => {
    setFailed(null);
    try {
      await onSubmit(request);
      reset();
      setSent("yes");
    } catch (error) {
      setFailed(sendErrorText(error));
    }
  });

  if (sent === "yes") {
    return (
      <div ref={focusOnShow} tabIndex={-1} className="py-6 text-center outline-none">
        <h3 className="text-site-part leading-tight font-semibold">{t("contact_thanks")}</h3>
        <p className="mt-2 mb-5.5 text-ink-muted">{t("contact_thanksText")}</p>
        <Button size="site" variant="outline" onClick={() => setSent("again")}>
          {t("contact_again")}
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={send} noValidate className="grid items-start gap-5 site-menu:grid-cols-2 site-menu:gap-6">
      <Field size="site" label={t("contact_name")} autoComplete="name" maxLength={MAX.short} autoFocus={sent === "again"} aria-required error={say(errors.name)} {...register("name")} />
      <PhoneField label={t("contact_phone")} placeholder="98XXXXXXXX" maxLength={30} aria-required error={say(errors.phone)} {...register("phone")} />
      <Field size="site" label={t("contact_shop")} note={t("optional")} autoComplete="organization" maxLength={MAX.short} error={say(errors.shop)} {...register("shop")} />
      <Field size="site" type="email" label={t("rowEmail")} note={t("optional")} autoComplete="email" maxLength={MAX.email} error={say(errors.email)} {...register("email")} />
      <div className="site-menu:col-span-2">
        <ChoiceGroup id="channels" label={t("contact_where")}>
          {CHANNELS.map((channel) => (
            <ChoiceChip key={channel} type="checkbox" value={channel} {...register("channels")}>
              {channel}
            </ChoiceChip>
          ))}
        </ChoiceGroup>
      </div>
      <div className="site-menu:col-span-2">
        <TextArea size="site" label={t("contact_message")} rows={5} maxLength={MAX.message} aria-required error={say(errors.message)} {...register("message")} />
      </div>
      <TrapField {...register("website")} />
      <div className="grid justify-items-center gap-4 pt-2 text-center site-menu:col-span-2">
        {failed && <Alert size="site">{common(failed)}</Alert>}
        <Button type="submit" size="site" disabled={!ready} loading={isSubmitting}>
          {isSubmitting ? common("sending") : t("contact_send")}
        </Button>
        <p className="text-site-small text-ink-muted">
          {t("contact_use")}{" "}
          <Link href={routes.privacy} className="font-medium whitespace-nowrap text-focus underline underline-offset-3">
            {t("privacyPolicy")}
          </Link>
        </p>
      </div>
    </form>
  );
}
