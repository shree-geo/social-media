"use client";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** The admin shell is added by each page, so a crash shows a standalone panel with a way back. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-dvh bg-paper">
      <ErrorPanel
        title="Something went wrong in the admin console"
        onRetry={reset}
        links={[{ href: "/admin/overview", label: "Go to Overview" }]}
        reference={error.digest}
      >
        Try again, and if it keeps happening, check the server log.
      </ErrorPanel>
    </main>
  );
}
