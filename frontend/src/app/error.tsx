"use client";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** Crash on the public site or the sign-in pages. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-dvh bg-paper">
      <ErrorPanel
        title="Something went wrong"
        onRetry={reset}
        links={[{ href: "/", label: "Go to the home page" }]}
        reference={error.digest}
      >
        This page could not be shown. Try again in a moment.
      </ErrorPanel>
    </main>
  );
}
