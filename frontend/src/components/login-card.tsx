"use client";

import { Check, Copy, Mail } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Panel } from "@/components/molecules/panel";
import type { LoginDetails } from "@/lib/api";
import { adDay } from "@/lib/dates";

export function CopyButton({ text, label }: { text: string; label: string }) {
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
      {copied ? "Copied" : label}
    </Button>
  );
}

/** What to tell someone after adding them or resetting their login. The link is shown only this once. */
export function SetupLinkDetails({ login }: { login: LoginDetails }) {
  const expires = login.expires_at ? adDay(login.expires_at) : "";
  return (
    <>
      {login.email_sent ? (
        <p className="mb-3 flex items-start gap-2 text-sm text-ink">
          <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            We emailed the link to <strong className="font-semibold">{login.email}</strong>. If they don&apos;t get it, send it yourself, for example on WhatsApp:
          </span>
        </p>
      ) : (
        <p className="mb-3 text-sm text-ink">No email was sent. Send them this message, for example on WhatsApp. They choose their own password with the link.</p>
      )}
      {login.share_message && <pre className="rounded-panel bg-sunken px-4 py-3 font-sans text-sm break-all whitespace-pre-wrap text-ink">{login.share_message}</pre>}
      <p className="mt-2 text-xs text-ink-muted">The link works once, until {expires}. You can make a new one with &ldquo;Reset login&rdquo;.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {login.share_message && <CopyButton text={login.share_message} label="Copy WhatsApp message" />}
        {login.setup_link && <CopyButton text={login.setup_link} label="Copy link only" />}
      </div>
    </>
  );
}

/** Shown once after adding someone or resetting their login. */
export function LoginCard({ name, login, onClose }: { name: string; login: LoginDetails; onClose: () => void }) {
  return (
    <Panel title={`Login for ${name}`} description="Shown only this once. They choose their own password; you never see it." className="mb-6 border-primary">
      {login.setup_link ? (
        <>
          <SetupLinkDetails login={login} />
          <div className="mt-3">
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Done
            </Button>
          </div>
        </>
      ) : (
        <>
          <Alert tone="info" title="They already have a login">
            {login.email} already uses the app for another business, so they keep their current password and will see your business after logging in.
          </Alert>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </>
      )}
    </Panel>
  );
}
