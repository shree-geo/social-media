"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { Panel } from "@/components/molecules/panel";
import { PasswordInput } from "@/components/password-input";
import { ApiError, api, type MfaSetup, type MfaStatus, type Realm } from "@/lib/api";

const BASE: Record<Realm, string> = { tenant: "/api/v1/auth", platform: "/api/v1/platform/auth" };
/** Server text as sent; our own offline message follows the screen language. */
function useFail() {
  const t = useTranslations("Security");
  return (err: unknown): string => (err instanceof ApiError ? err.message : t("offline"));
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const t = useTranslations("Security");
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <Alert tone="warning" title={t("saveCodesTitle")}>
        {t("saveCodesBody")}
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
          {copied ? t("copied") : t("copyCodes")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("saved")}
        </Button>
      </div>
    </div>
  );
}

/** Two-step login: turn on with an authenticator app, recovery codes, turn off. Same screen for staff and our team. */
export function SecurityPanel({ realm }: { realm: Realm }) {
  const t = useTranslations("Security");
  const fail = useFail();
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
      title={t("title")}
      description={t("description")}
    >
      {error && <Alert tone="error">{error}</Alert>}
      {s?.required && !s.enabled && (
        <Alert tone="warning" title={t("requiredTitle")}>
          {t("requiredBody")}
        </Alert>
      )}
      {codes ? (
        <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />
      ) : setup ? (
        <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
          <div className="size-48 shrink-0 rounded-control bg-white p-2 [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: setup.qr_svg }} aria-label={t("qr")} role="img" />
          <div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
              <li>{t("install")}</li>
              <li>{t("scan")}</li>
              <li>{t("enter")}</li>
            </ol>
            <p className="mt-3 text-xs text-ink-muted">
              {t("cantScan")} <span className="tabular font-semibold break-all text-ink select-all">{setup.secret}</span>
            </p>
            <form
              method="post"
              className="mt-4"
              onSubmit={(e) => {
                e.preventDefault();
                enable.mutate();
              }}
            >
              <Field label={t("code")} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} />
              <div className="flex gap-3">
                <Button type="submit" loading={enable.isPending} disabled={code.replace(/\s/g, "").length < 6}>
                  {t("turnOn")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSetup(null)}>
                  {t("cancel")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : s?.enabled ? (
        <div>
          <p className="flex items-center gap-2 font-medium text-success">
            <ShieldCheck className="size-5" aria-hidden /> {t("onLeft", { count: s.recovery_codes_left })}
          </p>
          {proof ? (
            <form
              method="post"
              className="mt-4 max-w-sm"
              onSubmit={(e) => {
                e.preventDefault();
                prove.mutate();
              }}
            >
              <p className="mb-3 text-sm text-ink-muted">
                {proof === "disable" ? t("proveOff") : t("proveRenew")}
              </p>
              <PasswordInput label={t("password")} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Field label={t("proofCode")} value={proofCode} onChange={(e) => setProofCode(e.target.value)} autoComplete="one-time-code" />
              <div className="flex gap-3">
                <Button type="submit" loading={prove.isPending} variant={proof === "disable" ? "danger" : "primary"} disabled={!password || !proofCode}>
                  {proof === "disable" ? t("turnOff") : t("getCodes")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => { setProof(null); setError(null); }}>
                  {t("cancel")}
                </Button>
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button type="button" size="sm" variant="secondary" onClick={() => setProof("renew")}>
                {t("newCodes")}
              </Button>
              {!s.required && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setProof("disable")}>
                  {t("turnOff")}
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <Button type="button" onClick={() => start.mutate()} loading={start.isPending || status.isLoading}>
          {t("setUp")}
        </Button>
      )}
    </Panel>
  );
}
