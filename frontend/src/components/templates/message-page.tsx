import type { ComponentProps, ReactNode } from "react";

import { Ring } from "@/components/atoms/ring";
import { HomeLink } from "@/components/molecules/home-link";
import { LanguageMenu } from "@/components/molecules/language-switch";
import { DarkSwitch } from "@/components/molecules/theme-switch";

/**
 * One message on a whole page: page not found, error, account paused. The ring shows the kind of message.
 * Errors inside the app and admin, where the sidebar stays, use `molecules/error-panel.tsx`.
 */
export function MessagePage({ look, title, children, actions }: { look: ComponentProps<typeof Ring>["look"]; title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-site text-ink">
      <header className="mx-auto grid w-full max-w-site-page grid-cols-[1fr_auto_1fr] items-center gap-2 px-site-gutter py-3 site-wide:py-4">
        <span aria-hidden />
        <HomeLink />
        <LanguageMenu className="col-start-3 justify-self-end" />
      </header>
      <main id="main" className="flex flex-1 flex-col items-center justify-center px-site-gutter pt-6 pb-12 text-center">
        <Ring look={look} className="size-40 site-menu:size-48" />
        <h1 className="mt-7 text-site-title-legal font-semibold site-menu:mt-8">{title}</h1>
        <p className="mt-3 max-w-115 text-site-intro leading-snug text-balance text-ink-muted">{children}</p>
        <div className="mt-8 flex w-full flex-col items-center gap-3">{actions}</div>
      </main>
      <div className="flex justify-center px-site-gutter pb-7">
        <DarkSwitch />
      </div>
    </div>
  );
}
