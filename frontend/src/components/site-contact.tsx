"use client";

import { Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { phoneDigits, useSiteContact } from "@/lib/site-contact";

const LINK = "text-primary underline";

/** Inline "email … or call …" for sentences; falls back to the contact page when nothing is set. */
export function ReachUs({ linkClassName = LINK, english = false }: { linkClassName?: string; english?: boolean }) {
  const t = useTranslations("Site");
  const { data } = useSiteContact();
  const email = data?.support_email;
  const phone = data?.support_phone;
  const emailLink = email && (
    <a href={`mailto:${email}`} className={linkClassName}>
      {email}
    </a>
  );
  const phoneLink = phone && (
    <a href={`tel:+${phoneDigits(phone)}`} className={`tabular ${linkClassName}`}>
      {phone}
    </a>
  );
  if (english) {
    // The legal pages stay in English, so the sentence they sit in does too.
    if (emailLink && phoneLink) return <>email {emailLink} or call {phoneLink}</>;
    if (emailLink) return <>email {emailLink}</>;
    if (phoneLink) return <>call {phoneLink}</>;
    return (
      <>
        use our{" "}
        <Link href="/contact" className={linkClassName}>
          contact page
        </Link>
      </>
    );
  }
  if (emailLink && phoneLink) return <>{t.rich("reachBoth", { email: () => emailLink, phone: () => phoneLink })}</>;
  if (emailLink) return <>{t.rich("reachEmail", { email: () => emailLink })}</>;
  if (phoneLink) return <>{t.rich("reachPhone", { phone: () => phoneLink })}</>;
  return (
    <>
      {t.rich("reachPage", {
        link: (c) => (
          <Link href="/contact" className={linkClassName}>
            {c}
          </Link>
        ),
      })}
    </>
  );
}

/** Footer line: phone · email, whichever are set. */
export function ContactLine() {
  const { data } = useSiteContact();
  const parts = [data?.support_phone, data?.support_email].filter(Boolean);
  return parts.length ? <> · {parts.join(" · ")}</> : null;
}

/** Contact page cards: call, WhatsApp, email. */
export function ContactCards() {
  const t = useTranslations("Site");
  const { data, isPending } = useSiteContact();
  if (isPending) return <div className="h-52" aria-hidden />;
  const phone = data?.support_phone;
  const email = data?.support_email;
  const cards: { icon: LucideIcon; title: string; value: string; href: string; note: string; tone: string }[] = [];
  if (phone) {
    const digits = phoneDigits(phone);
    cards.push({
      icon: Phone,
      title: t("cardCall"),
      value: phone,
      href: `tel:+${digits}`,
      note: t("cardCallNote"),
      tone: "bg-primary-soft text-primary",
    });
    cards.push({
      icon: MessageCircle,
      title: t("cardWhatsApp"),
      value: phone,
      href: `https://wa.me/${digits}`,
      note: t("cardWhatsAppNote"),
      tone: "bg-success-soft text-whatsapp",
    });
  }
  if (email) {
    cards.push({
      icon: Mail,
      title: t("cardEmail"),
      value: email,
      href: `mailto:${email}`,
      note: t("cardEmailNote"),
      tone: "bg-attention-soft text-attention-ink",
    });
  }
  if (!cards.length) {
    return (
      <p className="rounded-panel border border-line bg-surface p-6 text-ink-muted">{t("cardsSoon")}</p>
    );
  }
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {cards.map(({ icon: Icon, title, value, href, note, tone }) => (
        <li key={title}>
          <a href={href} className="block h-full rounded-panel border border-line bg-surface p-6 transition-colors hover:border-primary">
            <span className={`grid size-12 place-items-center rounded-full ${tone}`}>
              <Icon className="size-6" aria-hidden />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-ink">{title}</h2>
            <p className="tabular mt-1 font-medium break-all text-primary">{value}</p>
            <p className="mt-2 text-sm text-ink-muted">{note}</p>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** "or call 985-1234567" beside a call to action; nothing when no phone is set. */
export function CallLine({ className }: { className?: string }) {
  const t = useTranslations("Site");
  const { data } = useSiteContact();
  const phone = data?.support_phone;
  if (!phone) return null;
  return (
    <span className={className}>
      {t("orCall")}{" "}
      <a href={`tel:+${phoneDigits(phone)}`} className="tabular font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-primary">
        {phone}
      </a>
    </span>
  );
}
