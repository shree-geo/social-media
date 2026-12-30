import { CheckCircle2, Lock, Receipt, Truck } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/atoms/brand-mark";
import { Button, ChoiceChip } from "@/components/atoms/button";
import { IconTile } from "@/components/atoms/icon-tile";
import { Ring } from "@/components/atoms/ring";
import { SkipLink } from "@/components/atoms/skip-link";
import { IntlScope } from "@/components/intl-scope";
import { Alert } from "@/components/molecules/alert";
import { Disclosure } from "@/components/molecules/disclosure";
import { ChoiceGroup, Field, TextArea } from "@/components/molecules/form-fields";
import { InfoRow } from "@/components/molecules/info-row";
import { LanguageMenu } from "@/components/molecules/language-switch";
import { PhoneField } from "@/components/molecules/phone-field";
import { DarkSwitch } from "@/components/molecules/theme-switch";
import { PasswordInput } from "@/components/password-input";
import type { Locale } from "@/lib/locale";

import { samples } from "./_components/samples";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-10">
      <h2 className="mb-6 text-site-part font-semibold">{title}</h2>
      {children}
    </section>
  );
}

async function Parts() {
  const s = samples[(await getLocale()) as Locale];
  const t = await getTranslations("Common");
  return (
    <div className="min-h-dvh bg-site text-site-body text-ink">
      <SkipLink>{t("skipToContent")}</SkipLink>
      <div className="mx-auto max-w-site-page px-site-gutter">
        <header className="flex min-h-21 items-center gap-4">
          <BrandMark className="size-9" />
          <LanguageMenu className="ml-auto" />
          <DarkSwitch />
        </header>
        <main id="main">
          <h1 className="py-6 text-site-title font-semibold">Atoms and molecules</h1>

          <Part title="Button">
            <div className="flex flex-wrap gap-3">
              <Button size="site">{s.talk}</Button>
              <Button size="site" variant="outline">{s.how}</Button>
              <Button size="site" loading>{s.send}</Button>
              <Button size="site" disabled>{s.send}</Button>
            </div>
            <div className="mt-6 rounded-site-box bg-band p-6 text-on-band">
              <p className="text-site-part font-semibold">{s.tell}</p>
              <p className="mt-2 mb-6 text-on-band-soft">{s.tellBody}</p>
              <div className="flex flex-wrap gap-3">
                <Button size="site" variant="onBand">{s.talk}</Button>
                <Button size="site" variant="onBandOutline">{s.whatsapp}</Button>
              </div>
            </div>
          </Part>

          <Part title="Ring">
            <div className="flex flex-wrap gap-10">
              <Ring className="size-44" />
              <Ring look="missing" className="size-44" />
              <Ring look="loose" className="size-44" />
              <Ring look="idle" className="size-44" />
            </div>
          </Part>

          <Part title="IconTile">
            <div className="flex gap-4 rounded-site-box bg-site-quiet p-6">
              {[CheckCircle2, Receipt, Lock, Truck].map((icon, i) => (
                <IconTile key={i} icon={icon} />
              ))}
            </div>
          </Part>

          <Part title="Field, TextArea, PhoneField">
            <div className="grid items-start gap-6 site-menu:grid-cols-2">
              <Field size="site" id="a1" label={s.name} />
              <Field size="site" id="a2" label={s.name} error={s.nameError} />
              <Field size="site" id="a3" label={s.shop} note={s.optional} defaultValue="Rajan Shoes" />
              <Field size="site" id="a4" label={s.shop} defaultValue="Rajan Shoes" disabled />
              <PhoneField id="b1" label={s.phone} placeholder="98XXXXXXXX" />
              <PhoneField id="b2" label={s.phone} error={s.phoneError} defaultValue="98" />
              <TextArea size="site" id="c1" label={s.message} />
              <TextArea size="site" id="c2" label={s.message} error={s.messageError} />
            </div>
          </Part>

          <Part title="PasswordInput">
            <div className="grid items-start gap-6 site-menu:grid-cols-2">
              <PasswordInput size="site" id="d1" label={s.password} hint={s.passwordHint} autoComplete="off" />
              <PasswordInput size="site" id="d2" label={s.password} error={s.passwordError} autoComplete="off" />
            </div>
          </Part>

          <Part title="ChoiceGroup, ChoiceChip">
            <div className="grid gap-6">
              <ChoiceGroup id="e1" label={s.where}>
                <ChoiceChip type="checkbox" name="where" value="WhatsApp" defaultChecked>WhatsApp</ChoiceChip>
                <ChoiceChip type="checkbox" name="where" value="Messenger">Messenger</ChoiceChip>
                <ChoiceChip type="checkbox" name="where" value="Instagram" disabled>Instagram</ChoiceChip>
              </ChoiceGroup>
              <ChoiceGroup id="e2" label={s.who} error={s.whoError}>
                <ChoiceChip type="radio" name="who" value="customer">{s.whoCustomer}</ChoiceChip>
                <ChoiceChip type="radio" name="who" value="shop">{s.whoShop}</ChoiceChip>
              </ChoiceGroup>
            </div>
          </Part>

          <Part title="Alert">
            <div className="grid gap-4">
              <Alert size="site">{s.wrong}</Alert>
              <Alert size="site" tone="success">{s.tellBody}</Alert>
            </div>
          </Part>

          <Part title="Disclosure">
            {s.questions.map(([question, answer], i) => (
              <Disclosure key={question} name="questions" title={question} open={i === 0}>
                {answer}
              </Disclosure>
            ))}
            <div className="mt-6 max-w-sm">
              <Disclosure look="list" title={s.onThisPage}>
                {s.parts.map((part) => (
                  <p key={part} className="flex min-h-11 items-center">{part}</p>
                ))}
              </Disclosure>
            </div>
          </Part>

          <Part title="InfoRow">
            <dl className="grid gap-6 site-menu:grid-cols-3">
              <InfoRow label={s.contact} note={s.hours}>98XXXXXXXX</InfoRow>
              <InfoRow label="WhatsApp">98XXXXXXXX</InfoRow>
              <InfoRow label="Email">you@yourshop.com</InfoRow>
            </dl>
          </Part>
        </main>
      </div>
    </div>
  );
}

/** Every website part in every state, for checking by eye while building. In production this address does not exist. */
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <IntlScope only={["Common", "States"]}>
      <Parts />
    </IntlScope>
  );
}
