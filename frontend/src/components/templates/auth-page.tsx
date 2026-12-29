import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { RING_PARTS, type RingPart, RingShape } from "@/components/atoms/ring";
import { HomeLink } from "@/components/molecules/home-link";
import { LanguageMenu } from "@/components/molecules/language-switch";
import { DarkSwitch } from "@/components/molecules/theme-switch";
import { routes } from "@/config/routes";
import { cx } from "@/lib/cx";

const PLACE: Record<RingPart, string> = {
  chat: "bottom-7 left-0",
  order: "top-7 left-0",
  delivery: "top-7 right-0",
  payment: "right-0 bottom-1",
};

/** The ring, standing still, with "You" in the middle. It gets smaller on a low screen, so the form needs no scrolling. */
async function StillRing() {
  const t = await getTranslations("Site");
  const names = { chat: t("partChat"), order: t("partOrder"), delivery: t("partDelivery"), payment: t("partPayment") };
  return (
    <div className="relative h-[clamp(17rem,100dvh-22rem,23.75rem)] site-wide:h-[clamp(17rem,100dvh-22rem,28.25rem)]">
      <svg viewBox="-50 -50 100 100" className="absolute inset-0 m-auto h-[84%]" aria-hidden="true" focusable="false">
        {RING_PARTS.map((part) => (
          <RingShape key={part} part={part} />
        ))}
        <g transform="translate(0 -6.5) scale(.76)">
          <RingShape part="head" />
          <RingShape part="body" />
        </g>
      </svg>
      <span className="absolute inset-x-0 top-[59%] text-center text-site-part leading-snug font-bold">{t("home_you")}</span>
      {RING_PARTS.map((part) => (
        <span key={part} className={cx("absolute text-site-intro font-semibold", PLACE[part])}>
          {names[part]}
        </span>
      ))}
    </div>
  );
}

function SideWords({ title, text, className }: { title: string; text: string; className?: string }) {
  return (
    <div className={className}>
      <p className="text-site-title-auth leading-(--sc-site-leading-section) font-bold tracking-tight text-balance site-wide:text-site-section">{title}</p>
      <p className="mt-2 text-site-intro leading-snug text-balance text-ink-muted">{text}</p>
    </div>
  );
}

/**
 * Every log in and password page, for the shop and for our team: ring on the left, form on the right. A phone shows no ring.
 * `side` is the sentence under the ring. `sideCode` takes its place while the form asks for the two-step code
 * (the form marks that with `data-step="code"`), so the page itself needs no script.
 */
export async function AuthPage({
  audience = "shop",
  side,
  sideCode,
  children,
}: {
  audience?: "shop" | "admin";
  side?: { title: string; text: string };
  sideCode?: { title: string; text: string };
  children: ReactNode;
}) {
  const [t, site] = await Promise.all([getTranslations("Auth"), getTranslations("Site")]);
  return (
    <div className="group/auth relative flex min-h-dvh flex-col bg-site text-ink site-split:flex-row">
      <header className="bg-site-quiet site-split:w-1/2">
        {/* Stays in place when an error makes the form longer. */}
        <div className="flex flex-col px-5 py-3.5 site-split:sticky site-split:top-0 site-split:min-h-dvh site-split:px-10 site-split:pt-8 site-split:pb-12 site-wide:px-16">
          <div className="flex items-center gap-3">
            <HomeLink />
            {audience === "admin" && <span className="rounded-site-control border border-line-strong px-2.5 py-0.5 text-site-small font-semibold">{t("admin")}</span>}
          </div>
          <div className="my-auto hidden w-full max-w-130 pt-4 site-split:block">
            <StillRing />
            {side && (
              <div className="mt-7 min-h-43">
                <SideWords {...side} className={sideCode && "group-has-data-[step=code]/auth:hidden"} />
                {sideCode && <SideWords {...sideCode} className="hidden group-has-data-[step=code]/auth:block" />}
              </div>
            )}
          </div>
        </div>
      </header>
      <LanguageMenu className="absolute! top-3.5 right-3 site-split:top-8 site-split:right-12" />
      <div className="flex flex-1 flex-col px-5 pt-7 pb-5 site-split:px-12 site-split:pt-32 site-split:pb-8">
        <main id="main" className="mx-auto w-full max-w-110">
          {children}
        </main>
        <footer className="mx-auto mt-auto flex w-full max-w-110 items-center gap-6 pt-10 text-site-small">
          <Link href={routes.privacy} className="inline-flex min-h-11 items-center hover:underline">
            {site("footPrivacy")}
          </Link>
          <Link href={routes.terms} className="inline-flex min-h-11 items-center hover:underline">
            {site("footTerms")}
          </Link>
          <span className="ml-auto inline-flex">
            <DarkSwitch />
          </span>
        </footer>
      </div>
    </div>
  );
}
