"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, CheckCircle2, Clock, Loader2, ShieldCheck, Smartphone, SmartphoneNfc } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { Button, buttonClass } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Breadcrumbs } from "@/components/molecules/breadcrumbs";
import { PageFrame } from "@/components/molecules/page-frame";
import { useSetupError } from "@/hooks/use-setup-error";
import { api } from "@/lib/api";
import {
  SignupStopped,
  loadFacebookSdk,
  whatsappSignup,
  type SetupStarted,
  type SignupResult,
  type WhatsAppConnected,
} from "@/lib/channels";
import { cx } from "@/lib/cx";
import type { ConversationPage } from "@/lib/inbox";

type Mode = "new_number" | "coexistence";
type Step = "choose" | "finishing" | "test";

const STEP_KEYS = ["stepChoose", "stepSignup", "stepActivate", "stepTest"] as const;

const MODES: { key: Mode; prefix: "new" | "coex"; icon: typeof Smartphone }[] = [
  { key: "new_number", prefix: "new", icon: Smartphone },
  { key: "coexistence", prefix: "coex", icon: SmartphoneNfc },
];

/** Everything thrown during sign-up, as a sentence in the screen language. */
function useWhatsAppError() {
  const t = useTranslations("Connect");
  const generic = useSetupError("meta");
  return (err: unknown): string => {
    if (err instanceof SignupStopped) {
      if (err.reason === "cancelled") {
        return err.step ? t("err_signup_closed_at", { step: err.step.toLowerCase().replace(/_/g, " ") }) : t("err_signup_closed");
      }
      return `${t("err_wa_error")}${err.detail ? ` ${err.detail}` : ""}`;
    }
    return generic(err);
  };
}

function Stepper({ current }: { current: number }) {
  const t = useTranslations("Connect");
  return (
    <ol className="mb-8 flex items-center gap-2" aria-label={t("progress")}>
      {STEP_KEYS.map((key, i) => (
        <li key={key} className="flex flex-1 items-center gap-2">
          <span
            className={cx(
              "tabular grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
              i < current ? "bg-success text-white" : i === current ? "bg-primary text-on-primary" : "border border-line-strong text-ink-subtle",
            )}
            aria-current={i === current ? "step" : undefined}
          >
            {i < current ? <Check className="size-4" aria-hidden /> : i + 1}
          </span>
          <span className={cx("hidden text-sm sm:inline", i === current ? "font-medium text-ink" : "text-ink-muted")}>{t(`wa.${key}`)}</span>
          {i < STEP_KEYS.length - 1 && <span className="h-px flex-1 bg-line" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

function NameStatus({ status }: { status: string | null }) {
  const t = useTranslations("Connect.wa");
  const value = (status ?? "").toUpperCase();
  if (value === "APPROVED") {
    return (
      <p className="flex items-center gap-2 text-sm text-success">
        <CheckCircle2 className="size-4" aria-hidden />
        {t("nameOk")}
      </p>
    );
  }
  if (value === "DECLINED" || value === "REJECTED") {
    return (
      <p className="flex items-start gap-2 text-sm text-danger">
        <AlertTriangle className="mt-0.5 size-4" aria-hidden />
        {t("nameDeclined")}
      </p>
    );
  }
  return (
    <p className="flex items-start gap-2 text-sm text-attention-ink">
      <Clock className="mt-0.5 size-4" aria-hidden />
      {t("nameReview")}
    </p>
  );
}

function TestMessage({ connected, since }: { connected: WhatsAppConnected; since: number }) {
  const t = useTranslations("Connect");
  const arrived = useQuery({
    queryKey: ["whatsapp-test", since],
    queryFn: () => api<ConversationPage>("tenant", "GET", "/api/v1/conversations?provider=whatsapp&limit=5"),
    refetchInterval: (query) =>
      query.state.data?.items.some((c) => c.last_message_at && new Date(c.last_message_at).getTime() >= since) ? false : 3000,
  });
  const first = arrived.data?.items.find((c) => c.last_message_at && new Date(c.last_message_at).getTime() >= since);
  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{t("wa.isConnected")}</h1>
      <p className="tabular mt-1 text-lg text-ink">{connected.display_phone}</p>
      <div className="mt-3">
        <NameStatus status={connected.name_status} />
      </div>
      <p className="mt-6 text-ink-muted">
        {t("testIntro")} {t("wa.sendHello", { phone: connected.display_phone ?? "" })}
      </p>
      <div className="mt-4 rounded-panel border border-line bg-surface p-5">
        {first ? (
          <p className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-5 text-success" aria-hidden />
            <span>
              <span className="block font-medium text-ink">{t("received", { name: first.customer.display_name })}</span>
              <span className="text-sm text-ink-muted">{first.last_message_preview}</span>
            </span>
          </p>
        ) : (
          <p className="flex items-center gap-3 text-ink-muted">
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
            {t("waitingTest")}
          </p>
        )}
      </div>
      <div className="mt-6 rounded-panel bg-sunken p-4 text-sm text-ink-muted">
        {connected.coexistence ? (
          <p>{t("wa.coexNote")}</p>
        ) : (
          <p>{t("wa.newNote")}</p>
        )}
        <p className="mt-2">{t("wa.consent")}</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={first ? `/inbox/${first.id}` : "/inbox"}
          className={buttonClass("primary")}
        >
          {t("openInbox")}
        </Link>
        <Link href="/channels" className={buttonClass("ghost")}>
          {first ? t("done") : t("skipTest")}
        </Link>
      </div>
    </section>
  );
}

export function WhatsAppWizard() {
  const t = useTranslations("Connect");
  const tc = useTranslations("Channels");
  const errorMessage = useWhatsAppError();
  const [mode, setMode] = useState<Mode>("new_number");
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState<Step>("choose");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState<SignupResult | null>(null);
  const [connected, setConnected] = useState<WhatsAppConnected | null>(null);
  const [connectedAt, setConnectedAt] = useState(0);

  // A setup session per mode, plus Meta's SDK, ready before the click (pop-up blockers).
  const preparation = useQuery({
    queryKey: ["whatsapp-setup", mode, attempt],
    queryFn: async () => {
      const started = await api<SetupStarted>("tenant", "POST", "/api/v1/channels/setup-sessions", { provider: "whatsapp", mode });
      await loadFacebookSdk(started.app_id, started.graph_api_version);
      return started;
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const setup = preparation.data ?? null;
  const prepareError = preparation.error ? errorMessage(preparation.error) : null;

  async function finish(setupSession: SetupStarted, result: SignupResult | null, code: string | null) {
    if (!result) return;
    setBusy(true);
    setError(null);
    setStep("finishing");
    try {
      const done = await api<WhatsAppConnected>("tenant", "POST", `/api/v1/channels/setup-sessions/${setupSession.id}/whatsapp`, {
        state: setupSession.state,
        waba_id: result.wabaId,
        phone_number_id: result.phoneNumberId,
        ...(code ? { code } : {}),
      });
      setConnected(done);
      setConnectedAt(Date.now());
      setStep("test");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function startSignup() {
    if (!setup) return;
    setError(null);
    let result: SignupResult;
    try {
      result = await whatsappSignup(setup.login_config_id, mode); // opens synchronously within the click
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof SignupStopped) {
        void api("tenant", "POST", `/api/v1/channels/setup-sessions/${setup.id}/cancel`, {
          step: err.step,
          error: err.detail,
        }).catch(() => undefined);
        setAttempt((n) => n + 1); // the cancelled session is closed; prepare a fresh one
      }
      return;
    }
    setSignup(result);
    await finish(setup, result, result.code);
  }

  function startOver() {
    setSignup(null);
    setError(null);
    setStep("choose");
    setAttempt((n) => n + 1);
  }

  const stepIndex = step === "choose" ? (busy ? 1 : 0) : step === "finishing" ? 2 : 3;

  return (
    <PageFrame width="narrow">
      <Breadcrumbs items={[{ label: tc("title"), href: "/channels" }, { label: t("wa.connect") }]} className="mb-6" />
      <Stepper current={stepIndex} />

      {step === "choose" && (
        <section>
          <h1 className="font-display text-2xl font-semibold text-ink">{t("wa.connect")}</h1>
          <p className="mt-2 text-ink-muted">{t("wa.intro")}</p>
          <fieldset className="mt-6 grid gap-3">
            <legend className="sr-only">{t("wa.how")}</legend>
            {MODES.map((m) => {
              const Icon = m.icon;
              const selected = mode === m.key;
              return (
                <label
                  key={m.key}
                  className={cx(
                    "flex cursor-pointer gap-4 rounded-panel border p-4 transition-colors",
                    selected ? "border-primary bg-primary-soft/50" : "border-line bg-surface hover:border-line-strong",
                  )}
                >
                  <input type="radio" name="mode" className="mt-1 size-4 accent-[var(--sc-primary)]" checked={selected} onChange={() => setMode(m.key)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      <Icon className="size-5 text-primary" aria-hidden />
                      {t(`wa.${m.prefix}_title`)}
                    </span>
                    <span className="mt-1 block text-sm text-ink-muted">{t(`wa.${m.prefix}_body`)}</span>
                    {selected && (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
                        {[1, 2, 3].map((n) => (
                          <li key={n}>{t(`wa.${m.prefix}_need${n}`)}</li>
                        ))}
                      </ul>
                    )}
                  </span>
                </label>
              );
            })}
          </fieldset>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
            <ShieldCheck className="size-4 text-success" aria-hidden />
            {t("wa.stays")}
          </p>
          {(error ?? prepareError) && (
            <div className="mt-6">
              <Alert tone="error">{error ?? prepareError}</Alert>
            </div>
          )}
          <Button className="mt-6 w-full sm:w-auto" onClick={startSignup} disabled={!preparation.isSuccess} loading={busy}>
            {preparation.isSuccess ? t("continueFb") : preparation.isError ? t("notAvailable") : t("gettingReady")}
          </Button>
          <p className="mt-3 text-sm text-ink-subtle">
            {t("wa.metaWindow")}
          </p>
        </section>
      )}

      {step === "finishing" && (
        <section>
          <h1 className="font-display text-2xl font-semibold text-ink">{error ? t("wa.almost") : t("wa.finishing")}</h1>
          {error ? (
            <>
              <div className="mt-6">
                <Alert tone="error">{error}</Alert>
              </div>
              <div className="flex flex-wrap gap-3">
                {/* Retrying continues from the failed step; Meta's code is not needed again. */}
                <Button onClick={() => setup && finish(setup, signup, null)} loading={busy}>
                  {t("tryAgain")}
                </Button>
                <Button variant="ghost" onClick={startOver}>
                  {t("startOver")}
                </Button>
              </div>
            </>
          ) : (
            <ul className="mt-6 space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <li key={n} className="flex items-center gap-3 text-ink">
                  <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
                  {t(`wa.fin${n}`)}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {step === "test" && connected && <TestMessage connected={connected} since={connectedAt} />}
    </PageFrame>
  );
}
