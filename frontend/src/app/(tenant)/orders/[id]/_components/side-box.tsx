"use client";

import { type ReactNode } from "react";

export function SideBox({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-panel border border-line bg-surface px-5 py-4">
      <header className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold text-ink">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
