"use client";

import { LogOut, PauseCircle } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { BrandMark } from "@/components/brand-mark";
import { ContactCards, ReachUs } from "@/components/site-contact";
import { brand } from "@/config/brand";
import type { Me } from "@/lib/api";

const WHY: Record<string, { title: string; body: string }> = {
  SUSPENDED: { title: "Your account is paused", body: "We've paused access to your business for now." },
  CANCELLED: { title: "Your subscription was cancelled", body: "Access to your business has been switched off." },
};
const NO_PLAN = { title: "Your account isn't active yet", body: "Your business doesn't have an active subscription." };

/** Shown instead of the app when the business is suspended or cancelled (the server blocks everything else). */
export function SuspendedNotice({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const why = (me.subscription.status && WHY[me.subscription.status]) || NO_PLAN;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <BrandMark className="size-12 ring-1 ring-line" />
      <div className="grid justify-items-center gap-3">
        <PauseCircle className="size-10 text-attention" aria-hidden />
        <h1 className="font-display text-2xl font-semibold text-ink">{why.title}</h1>
        <p className="text-ink-muted">
          {why.body} Your customers, orders and invoices are safe and will be there when access is restored. To fix this, <ReachUs />.
        </p>
        <p className="text-sm text-ink-subtle">
          {me.business_name} · signed in as {me.full_name}
        </p>
      </div>
      <div className="w-full text-left">
        <ContactCards />
      </div>
      <Button variant="secondary" icon={LogOut} onClick={onLogout}>
        Log out
      </Button>
      <p className="text-xs text-ink-subtle">{brand.name}</p>
    </main>
  );
}
