import { NextIntlClientProvider } from "next-intl";
import { Suspense, type ReactNode } from "react";

import { LangSync } from "@/components/lang-sync";

async function Scope({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider>
      <LangSync />
      {children}
    </NextIntlClientProvider>
  );
}

/**
 * Gives a part of the app the chosen language. The language is read from a cookie, which makes the
 * content below it dynamic, so it sits in its own Suspense and the rest of the site stays static.
 */
export function IntlScope({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Scope>{children}</Scope>
    </Suspense>
  );
}
