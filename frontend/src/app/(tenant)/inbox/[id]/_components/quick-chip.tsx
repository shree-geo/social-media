"use client";

import { Check } from "lucide-react";

export function QuickChip({ icon: Icon, onClick, children }: { icon: typeof Check; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium whitespace-nowrap text-primary hover:bg-primary hover:text-on-primary"
    >
      <Icon className="size-3.5" aria-hidden />
      {children}
    </button>
  );
}
