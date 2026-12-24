"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { Panel } from "@/components/molecules/panel";
import { PasswordInput } from "@/components/password-input";
import { ApiError, api, type MfaSetup, type MfaStatus, type Realm } from "@/lib/api";

const BASE: Record<Realm, string> = { tenant: "/api/v1/auth", platform: "/api/v1/platform/auth" };
const OFFLINE = "Can't reach the server. Check your internet connection and try again.";

function fail(err: unknown): string {
  return err instanceof ApiError ? err.message : OFFLINE;
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <Alert tone="warning" title="Save these recovery codes now">
        If you lose your phone, each code lets you log in once. They are shown only this once. Keep them somewhere safe, away from your phone.
      </Alert>
      <ul className="tabular grid grid-cols-2 gap-2 rounded-panel bg-sunken px-4 py-4 text-lg font-semibold tracking-wide text-ink">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="mt-4 flex gap-3">
        <Button
          type="button"
          size="sm"
          icon={copied ? Check : Copy}
          variant={copied ? "secondary" : "primary"}
          onClick={async () => {
            await navigator.clipboard.writeText(codes.join("\n"));
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy codes"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          I&apos;ve saved them
        </Button>
      </div>
    </div>
  );
}

/** Two-step login: turn on with an authenticator app, recovery codes, turn off. Same screen for staff and our team. */
export function SecurityPanel({ realm }: { realm: Realm }) {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ["mfa-status", realm], queryFn: () => api<MfaStatus>(realm, "GET", `${BASE[realm]}/mfa/status`) });
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proof, setProof] = useState<null | "disable" | "renew">(null);
  const [password, setPassword] = useState("");
  const [proofCode, setProofCode] = useState("");

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["mfa-status", realm] });
    void queryClient.invalidateQueries({ queryKey: [realm === "tenant" ? "me" : "platform-me"] });
  }

  const start = useMutation({
    mutationFn: () => api<MfaSetup>(realm, "POST", `${BASE[realm]}/mfa/setup`),
    onSuccess: (data) => {
      setSetup(data);
      setError(null);
    },
    onError: (e) => setError(fail(e)),
  });
  const enable = useMutation({
    mutationFn: () => api<{ recovery_codes: string[] }>(realm, "POST", `${BASE[realm]}/mfa/enable`, { code: code.replace(/\s/g, "") }),
    onSuccess: (data) => {
      setCodes(data.recovery_codes);
      setSetup(null);
      setCode("");
      setError(null);
      refresh();
    },
    onError: (e) => setError(fail(e)),
  });
  const prove = useMutation({
    mutationFn: async () => {
      const body = { password, ...(proofCode.includes("-") || proofCode.length > 7 ? { recovery_code: proofCode } : { code: proofCode.replace(/\s/g, "") }) };
      if (proof === "disable") {
        await api(realm, "POST", `${BASE[realm]}/mfa/disable`, body);
        return null;
      }
      return (await api<{ recovery_codes: string[] }>(realm, "POST", `${BASE[realm]}/mfa/recovery-codes`, body)).recovery_codes;
    },
    onSuccess: (renewed) => {
      if (renewed) setCodes(renewed);
      setProof(null);
      setPassword("");
      setProofCode("");
      setError(null);
      refresh();
    },
    onError: (e) => setError(fail(e)),
  });

  const s = status.data;
  return (
    <Panel
      title="Two-step login"
      description="After your password, you enter a 6-digit code from an authenticator app on your phone. Even if someone learns your password, they can't log in."
    >
      {error && <Alert tone="error">{error}</Alert>}
      {s?.required && !s.enabled && (
        <Alert tone="warning" title="Required for our team">
          Set this up to continue. You can&apos;t use the admin console without it.
        </Alert>
      )}
      {codes ? (
        <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />
      ) : setup ? (
        <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
          <div className="size-48 shrink-0 rounded-control bg-white p-2 [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: setup.qr_svg }} aria-label="QR code" role="img" />
          <div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
              <li>Install an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…).</li>
              <li>Scan this code with it, or type the key below.</li>
              <li>Enter the 6-digit code the app shows.</li>
            </ol>
            <p className="mt-3 text-xs text-ink-muted">
              Can&apos;t scan? Key: <span className="tabular font-semibold break-all text-ink select-all">{setup.secret}</span>
            </p>
            <form
              className="mt-4"
              onSubmit={(e) => {
                e.preventDefault();
                enable.mutate();
              }}
            >
              <Field label="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} />
              <div className="flex gap-3">
                <Button type="submit" loading={enable.isPending} disabled={code.replace(/\s/g, "").length < 6}>
                  Turn on
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSetup(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : s?.enabled ? (
        <div>
          <p className="flex items-center gap-2 font-medium text-success">
            <ShieldCheck className="size-5" aria-hidden /> On. {s.recovery_codes_left} recovery {s.recovery_codes_left === 1 ? "code" : "codes"} left.
          </p>
          {proof ? (
            <form
              className="mt-4 max-w-sm"
              onSubmit={(e) => {
                e.preventDefault();
                prove.mutate();
              }}
            >
              <p className="mb-3 text-sm text-ink-muted">
                {proof === "disable" ? "To turn it off, confirm it's you." : "To get new recovery codes (the old ones stop working), confirm it's you."}
              </p>
              <PasswordInput label="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Field label="Code from your app, or a recovery code" value={proofCode} onChange={(e) => setProofCode(e.target.value)} autoComplete="one-time-code" />
              <div className="flex gap-3">
                <Button type="submit" loading={prove.isPending} variant={proof === "disable" ? "danger" : "primary"} disabled={!password || !proofCode}>
                  {proof === "disable" ? "Turn off" : "Get new codes"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => { setProof(null); setError(null); }}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button type="button" size="sm" variant="secondary" onClick={() => setProof("renew")}>
                New recovery codes
              </Button>
              {!s.required && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setProof("disable")}>
                  Turn off
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <Button type="button" onClick={() => start.mutate()} loading={start.isPending || status.isLoading}>
          Set up two-step login
        </Button>
      )}
    </Panel>
  );
}
