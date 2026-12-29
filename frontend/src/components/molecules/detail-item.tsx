import type { ReactNode } from "react";

/** One fact in the admin console: its name, and the value under it. Put them inside a `<dl>`. */
export function DetailItem({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-ink-muted">{term}</dt>
      <dd className="wrap-anywhere text-ink">{children}</dd>
    </div>
  );
}
