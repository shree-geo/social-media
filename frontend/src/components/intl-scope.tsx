import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { Suspense, type ReactNode } from "react";

import { LangSync } from "@/components/lang-sync";

type Props = { children: ReactNode; only?: readonly string[] };

async function Scope({ children, only }: Props) {
  const all = await getMessages();
  const messages = only ? Object.fromEntries(only.map((name) => [name, all[name]])) : all;
  return (
    <NextIntlClientProvider messages={messages}>
      <LangSync />
      {children}
    </NextIntlClientProvider>
  );
}

/**
 * Gives a part of the app the chosen language. The language is read from a cookie, which makes the
 * content below it dynamic, so it sits in its own Suspense and the rest of the site stays static.
 *
 * `only` names the text groups that client components below use ("Site", "Common"), so a visitor does not
 * download the words of the whole app. Server components read every text without it.
 */
export function IntlScope({ children, only }: Props) {
  return (
    <Suspense fallback={null}>
      <Scope only={only}>{children}</Scope>
    </Suspense>
  );
}
