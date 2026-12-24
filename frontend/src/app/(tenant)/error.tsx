"use client";

import { ErrorPanel } from "@/components/molecules/error-panel";

/** A page crashed. The sidebar (tenant layout) stays; only the page area is replaced. */
export default function TenantError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-w-0 flex-1">
      <ErrorPanel
        title="Something went wrong on this page"
        onRetry={reset}
        links={[{ href: "/dashboard", label: "Go to Home" }]}
        reference={error.digest}
      >
        Nothing you entered elsewhere is lost. Try again, and if it keeps happening, contact support.
      </ErrorPanel>
    </main>
  );
}
