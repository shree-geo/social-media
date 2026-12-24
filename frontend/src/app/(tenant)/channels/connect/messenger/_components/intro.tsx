"use client";

import { MessageCircle, ShieldCheck } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import type { Copy } from "@/lib/page-channel";

export function Intro({
  copy,
  ready,
  unavailable,
  busy,
  error,
  onContinue,
}: {
  copy: Copy;
  ready: boolean;
  unavailable: boolean;
  busy: boolean;
  error: string | null;
  onContinue: () => void;
}) {
  return (
    <section>
      <h1 className="font-display text-2xl font-semibold text-ink">{copy.intro.title}</h1>
      <p className="mt-2 text-ink-muted">{copy.intro.body}</p>
      <ol className="mt-6 space-y-3">
        {copy.intro.steps.map((text, i) => (
          <li key={text} className="flex gap-3">
            <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{i + 1}</span>
            <span className="text-ink">{text}</span>
          </li>
        ))}
      </ol>
      <div className="mt-6 rounded-panel bg-sunken p-4 text-sm text-ink-muted">
        <p className="font-medium text-ink">Before you start</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {copy.intro.before.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
        <ShieldCheck className="size-4 text-success" aria-hidden />
        You type your password into Facebook&apos;s own window. We never see it.
      </p>
      {error && (
        <div className="mt-6">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <Button className="mt-6 w-full sm:w-auto" onClick={onContinue} disabled={!ready} loading={busy} icon={MessageCircle}>
        {ready ? "Continue with Facebook" : unavailable ? "Not available right now" : "Getting ready…"}
      </Button>
    </section>
  );
}
