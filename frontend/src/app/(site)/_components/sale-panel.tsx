import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** One line of an example order, parcel or payment. */
export function SaleRow({ name, note, value }: { name: string; note?: string; value: string }) {
  return (
    <div className="flex min-h-15.25 items-center justify-between gap-4 leading-tight not-first:border-t not-first:border-line">
      <p className="min-w-0">
        <span className="block font-semibold">{name}</span>
        {note && <span className="block text-site-small leading-tight text-ink-muted">{note}</span>}
      </p>
      <span className="tabular font-semibold whitespace-nowrap">{value}</span>
    </div>
  );
}

/** An example chat message, in Nepali written with English letters. */
export function SaleMessage({ mine, children }: { mine?: boolean; children: ReactNode }) {
  return (
    <p lang="ne-Latn" className={cx("max-w-[96%] rounded-site-control px-3.5 py-1.5 leading-snug site-wide:max-w-[88%]", mine ? "self-end border border-line" : "self-start bg-site-quiet")}>
      {children}
    </p>
  );
}

/** The text beside the ring for one part of the sale: what happens, an example, and three points. */
export function SalePanel({ title, text, head, status, points, children }: { title: string; text: string; head: string; status: string; points: string[]; children: ReactNode }) {
  return (
    <>
      <h3 className="text-site-part leading-tight font-bold">{title}</h3>
      <p className="mt-2 text-site-intro leading-snug">{text}</p>
      <div className="mt-4.5 rounded-site-box border border-line px-4 site-wide:px-5.5">
        <p className="flex justify-between gap-4 py-2.5 text-site-small text-ink-muted">
          {head}
          <span className="font-semibold text-ink">{status}</span>
        </p>
        <div className="flex min-h-46 flex-col justify-center border-t border-line">{children}</div>
      </div>
      <ul className="mt-4 grid gap-2 leading-snug text-ink-muted">
        {points.map((point) => (
          <li key={point} className="relative pl-5 before:absolute before:top-[0.65em] before:left-0 before:h-0.5 before:w-2 before:bg-line-strong">
            {point}
          </li>
        ))}
      </ul>
    </>
  );
}
