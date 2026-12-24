"use client";

import { ErrorPanel } from "@/components/molecules/error-panel";

import "./globals.css";

/** Last resort: the root layout itself failed, so this page brings its own <html>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-paper text-ink">
        <ErrorPanel title="Something went wrong" onRetry={reset} reference={error.digest}>
          The app could not start. Try again in a moment.
        </ErrorPanel>
      </body>
    </html>
  );
}
