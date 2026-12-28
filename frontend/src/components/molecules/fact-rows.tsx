import type { ReactNode } from "react";

/** Facts with a line between them: the name on the left, what it means on the right; under each other on a phone. */
export function FactRows({ rows }: { rows: { name: string; value: ReactNode }[] }) {
  return (
    <dl className="mt-1.5 mb-4 border-b border-line text-site-body leading-snug">
      {rows.map(({ name, value }) => (
        <div key={name} className="grid gap-x-4 gap-y-0.5 border-t border-line py-3.5 site-phone:grid-cols-[46%_minmax(0,1fr)]">
          <dt className="font-semibold text-ink">{name}</dt>
          <dd className="wrap-anywhere text-ink-muted">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
