"use client";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** A console page crashed. The sidebar (console layout) stays; only the content area is replaced. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorPanel
      title="Something went wrong on this page"
      onRetry={reset}
      links={[{ href: "/admin/overview", label: "Go to Overview" }]}
      reference={error.digest}
    >
      Try again, and if it keeps happening, check the server log.
    </ErrorPanel>
  );
}
