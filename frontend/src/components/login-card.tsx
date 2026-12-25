"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import type { LoginDetails } from "@/lib/api";
import { adDay } from "@/lib/dates";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const t = useTranslations("LoginCard");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant={copied ? "secondary" : "primary"}
      icon={copied ? Check : Copy}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
    >
      {copied ? t("copied") : label}
    </Button>
  );
}

/** What to tell someone after adding them or resetting their login. The link is shown only this once. */
export function SetupLinkDetails({ login }: { login: LoginDetails }) {
  const t = useTranslations("LoginCard");
  const expires = login.expires_at ? adDay(login.expires_at) : "";
  return (
    <>
      {login.email_sent ? (
        <p className="mb-3 flex items-start gap-2 text-sm text-ink">
          <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>{t.rich("emailed", { email: login.email, b: (chunks) => <strong className="font-semibold">{chunks}</strong> })}</span>
        </p>
      ) : (
        <p className="mb-3 text-sm text-ink">{t("noEmail")}</p>
      )}
      {login.share_message && <pre className="rounded-panel bg-sunken px-4 py-3 font-sans text-sm break-all whitespace-pre-wrap text-ink">{login.share_message}</pre>}
      <p className="mt-2 text-xs text-ink-muted">{t("onceUntil", { date: expires })}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {login.share_message && <CopyButton text={login.share_message} label={t("copyMessage")} />}
        {login.setup_link && <CopyButton text={login.setup_link} label={t("copyLink")} />}
      </div>
    </>
  );
}

/** Shown once after adding someone or resetting their login. */
export function LoginCard({ name, login, onClose }: { name: string; login: LoginDetails; onClose: () => void }) {
  const t = useTranslations("LoginCard");
  return (
    <Panel title={t("loginFor", { name })} description={t("shownOnce")} className="mb-6 border-primary">
      {login.setup_link ? (
        <>
          <SetupLinkDetails login={login} />
          <div className="mt-3">
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              {t("done")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Alert tone="info" title={t("haveLogin")}>
            {t("haveLoginBody", { email: login.email })}
          </Alert>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            {t("done")}
          </Button>
        </>
      )}
    </Panel>
  );
}
