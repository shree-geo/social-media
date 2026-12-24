"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { api, ApiError } from "@/lib/api";
import { type Authorized, facebookLogin, loadFacebookSdk, type PageResult, type SetupStarted } from "@/lib/channels";
import { COPY, errorMessage, type PageChannel, type Step } from "@/lib/page-channel";

import { ChoosePages } from "./_components/choose-pages";
import { Connecting } from "./_components/connecting";
import { Intro } from "./_components/intro";
import { Stepper } from "./_components/stepper";
import { TestMessage } from "./_components/test-message";

export function MessengerWizard({ channel = "messenger" }: { channel?: PageChannel }) {
  const copy = COPY[channel];
  const [step, setStep] = useState<Step>("intro");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authorized, setAuthorized] = useState<Authorized | null>(null);
  const [results, setResults] = useState<PageResult[] | null>(null);
  const [connectedAt, setConnectedAt] = useState(0);

  // Start a setup session and load Facebook's SDK *before* the click: the login pop-up
  // must open directly from the click, or browsers block it. A new attempt starts a new session.
  const preparation = useQuery({
    queryKey: [`${channel}-setup`, attempt],
    queryFn: async () => {
      const started = await api<SetupStarted>(
        "tenant",
        "POST",
        "/api/v1/channels/setup-sessions",
        channel === "instagram" ? { provider: "instagram", mode: "account" } : { provider: "messenger" },
      );
      await loadFacebookSdk(started.app_id, started.graph_api_version);
      return started;
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const setup: SetupStarted | null = preparation.data ?? null;
  const sdkReady = preparation.isSuccess;
  const prepareError = preparation.error
    ? preparation.error instanceof Error && preparation.error.message === "sdk_failed"
      ? "Facebook couldn't be loaded. Check your connection or ad blocker, then refresh."
      : errorMessage(preparation.error)
    : null;
  const prepare = () => setAttempt((n) => n + 1);

  async function login() {
    if (!setup) return;
    setError(null);
    let token: string;
    try {
      token = await facebookLogin(setup.login_config_id); // opens synchronously within the click
    } catch (err) {
      setError(errorMessage(err));
      return;
    }
    setBusy(true);
    try {
      const result = await api<Authorized>("tenant", "POST", `/api/v1/channels/setup-sessions/${setup.id}/authorize`, {
        state: setup.state,
        access_token: token,
      });
      setAuthorized(result);
      setStep("choose");
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && ["setup_expired", "invalid_state", "setup_closed"].includes(err.code)) prepare();
    } finally {
      setBusy(false);
    }
  }

  async function connect(pageIds: string[]) {
    if (!setup) return;
    setError(null);
    setBusy(true);
    setStep("connecting");
    setConnectedAt(Date.now());
    try {
      const outcome = await api<PageResult[]>("tenant", "POST", `/api/v1/channels/setup-sessions/${setup.id}/complete`, { page_ids: pageIds });
      setResults(outcome);
      if (outcome.some((r) => r.ok)) setTimeout(() => setStep("test"), 1200);
    } catch (err) {
      setError(errorMessage(err));
      setStep("choose");
    } finally {
      setBusy(false);
    }
  }

  function restart() {
    setAuthorized(null);
    setResults(null);
    setError(null);
    setStep("intro");
    prepare();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <Link href="/channels" className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        Channels
      </Link>
      <Stepper current={step} copy={copy} />
      {step === "intro" && <Intro copy={copy} ready={sdkReady} unavailable={preparation.isError} busy={busy} error={error ?? prepareError} onContinue={login} />}
      {step === "choose" && authorized && (
        <ChoosePages copy={copy} authorized={authorized} error={error} busy={busy} onConnect={connect} onRetry={restart} />
      )}
      {step === "connecting" && (
        <>
          <Connecting copy={copy} results={results} />
          {results && !results.some((r) => r.ok) && (
            <Button className="mt-6" onClick={restart}>
              Try again
            </Button>
          )}
        </>
      )}
      {step === "test" && results && <TestMessage channel={channel} pages={results.filter((r) => r.ok)} since={connectedAt} />}
    </main>
  );
}

