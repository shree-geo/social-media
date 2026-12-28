"use client";

import { LogOut, PauseCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/atoms/button";
import { BrandMark } from "@/components/brand-mark";
import { ContactCards, ReachUs } from "@/components/site-contact";
import { brand } from "@/config/brand";
import type { Me } from "@/lib/api";


/** Shown instead of the app when the business is suspended or cancelled (the server blocks everything else). */
export function SuspendedNotice({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const t = useTranslations("Site");
  const status = me.subscription.status === "SUSPENDED" || me.subscription.status === "CANCELLED" ? me.subscription.status : "NONE";
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <BrandMark className="size-12 ring-1 ring-line" />
      <div className="grid justify-items-center gap-3">
        <PauseCircle className="size-10 text-attention" aria-hidden />
        <h1 className="font-display text-2xl font-semibold text-ink">{t(`susp_${status}_title`)}</h1>
        <p className="text-ink-muted">
          {t(`susp_${status}_body`)} {t("suspSafe")} <ReachUs />.
        </p>
        <p className="text-sm text-ink-subtle">
          {t("signedInAs", { business: me.business_name, name: me.full_name })}
        </p>
      </div>
      <div className="w-full text-left">
        <ContactCards />
      </div>
      <Button variant="secondary" icon={LogOut} onClick={onLogout}>
        {t("logOut")}
      </Button>
      <p className="text-xs text-ink-subtle">{brand.name}</p>
    </main>
  );
}
