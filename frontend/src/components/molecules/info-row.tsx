import type { ReactNode } from "react";

/** One fact with its name above it, such as a phone number and the opening hours. Put rows inside a `<dl>`. */
export function InfoRow({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-site-small leading-snug text-ink-muted">{label}</dt>
      <dd className="text-site-intro leading-snug font-semibold wrap-anywhere text-ink">{children}</dd>
      {note && <dd className="text-site-small text-ink-muted">{note}</dd>}
    </div>
  );
}
