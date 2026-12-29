"use client";

import { NextIntlClientProvider } from "next-intl";
import { useLayoutEffect } from "react";

import { Button } from "@/components/atoms/button";
import { LangSync } from "@/components/lang-sync";
import { MessagePage } from "@/components/templates/message-page";
import { useErrorWords } from "@/hooks/use-error-words";
import { applyTheme, readChoice } from "@/lib/theme";

/** Crash on the public site or the log in pages. It sits outside the language scope, so it brings its own few words. */
export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { locale, ...w } = useErrorWords();
  // After a crash on the server the browser builds the page itself, and the early theme script does not run.
  useLayoutEffect(() => applyTheme(readChoice()), []);
  return (
    <NextIntlClientProvider locale={locale} messages={{ Common: w.common }}>
      <LangSync />
      <MessagePage
        look="loose"
        title={w.title}
        actions={
          <>
            <Button size="site" onClick={retry}>
              {w.retry}
            </Button>
            {error.digest && (
              <p className="text-site-small text-ink-muted">
                {w.reference}: {error.digest}
              </p>
            )}
          </>
        }
      >
        {w.body}
      </MessagePage>
    </NextIntlClientProvider>
  );
}
