"use client";

import { useErrorWords } from "@/hooks/use-error-words";
import { ErrorPanel } from "@/components/molecules/error-panel";

/** Crash on the public site or the sign-in pages. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const w = useErrorWords();
  return (
    <main className="min-h-dvh bg-paper">
      <ErrorPanel
        title={w.title}
        onRetry={reset}
        retryLabel={w.retry}
        referenceLabel={w.reference}
        links={[{ href: "/", label: w.home }]}
        reference={error.digest}
      >
        {w.body}
      </ErrorPanel>
    </main>
  );
}
