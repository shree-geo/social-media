import { MessagesSquare, ShoppingBag, Truck, Wallet, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { AuthHelp } from "@/components/auth-help";
import { BrandMark } from "@/components/brand-mark";
import { LanguageSwitch } from "@/components/molecules/language-switch";
import { brand } from "@/config/brand";

/** What the product does, in the order a sale happens. */
const FLOW: { icon: LucideIcon; key: "flowInbox" | "flowOrder" | "flowPayments" | "flowDeliveries" }[] = [
  { icon: MessagesSquare, key: "flowInbox" },
  { icon: ShoppingBag, key: "flowOrder" },
  { icon: Wallet, key: "flowPayments" },
  { icon: Truck, key: "flowDeliveries" },
];

/** Login / password screens: brand panel with what the product does, form on the right (stacked on phones). */
export function AuthScreen({ children, audience = "business" }: { children: ReactNode; audience?: "business" | "admin" }) {
  const t = useTranslations("Auth");
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-1">
      <aside className="bg-nav text-nav-ink">
        <div className="flex h-full flex-col justify-between gap-10 px-6 py-6 lg:px-12 lg:py-12">
          <div>
            <p className="flex items-center gap-2 text-lg font-semibold">
              <BrandMark className="size-9 ring-1 ring-nav-line" />
              {brand.name}
              {audience === "admin" && <span className="font-normal opacity-75">{t("admin")}</span>}
            </p>
            <p className="mt-1 text-sm opacity-80 lg:hidden">{brand.statementNe}</p>
          </div>
          <div className="hidden lg:block">
            <p className="font-display text-4xl leading-[1.05] font-semibold">{brand.statement}</p>
            <p className="mt-3 text-xl opacity-80">{brand.statementNe}</p>
            <ol className="mt-10 grid gap-5">
              {FLOW.map(({ icon: Icon, key }) => (
                <li key={key} className="flex items-start gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-control bg-nav-marker text-on-attention">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-semibold">{t(key)}</span>
                    <span className="block text-sm opacity-75">{t(`${key}Text`)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <p className="hidden text-sm opacity-70 lg:block">
            <AuthHelp /> ·{" "}
            <Link href="/privacy" className="underline hover:opacity-100">
              {t("privacy")}
            </Link> ·{" "}
            <Link href="/terms" className="underline hover:opacity-100">
              {t("terms")}
            </Link>
          </p>
        </div>
      </aside>
      <section className="flex items-start justify-center px-4 py-10 sm:items-center sm:px-6">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-end">
            <LanguageSwitch />
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
