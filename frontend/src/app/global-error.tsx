"use client";

import { useErrorWords } from "@/hooks/use-error-words";
import { ErrorPanel } from "@/components/molecules/error-panel";

import "./globals.css";

/** Last resort: the root layout itself failed, so this page brings its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const w = useErrorWords();
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-paper text-ink">
        <ErrorPanel title={w.title} onRetry={reset} retryLabel={w.retry} referenceLabel={w.reference} reference={error.digest}>
          {w.appBody}
        </ErrorPanel>
      </body>
    </html>
  );
}
