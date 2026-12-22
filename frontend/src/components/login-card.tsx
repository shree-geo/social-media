"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Alert, Button, Panel } from "@/components/ui";
import type { LoginDetails } from "@/lib/api";

function CopyButton({ text, label }: { text: string; label: string }) {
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

/** Shown once after adding someone or resetting their login: the password is never shown again. */
export function LoginCard({ name, login, onClose }: { name: string; login: LoginDetails; onClose: () => void }) {
  return (
    <Panel title={`Login for ${name}`} description="Send this now. The password is shown only this once." className="mb-6 border-primary">
      {login.temporary_password ? (
        <>
          {login.share_message && (
            <pre className="rounded-panel bg-sunken px-4 py-3 font-sans text-sm whitespace-pre-wrap text-ink">{login.share_message}</pre>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {login.share_message && <CopyButton text={login.share_message} label="Copy WhatsApp message" />}
            <CopyButton text={login.temporary_password} label="Copy password only" />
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
