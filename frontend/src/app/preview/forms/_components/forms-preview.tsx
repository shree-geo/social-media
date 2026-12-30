"use client";

import { LanguageMenu } from "@/components/molecules/language-switch";
import { DarkSwitch } from "@/components/molecules/theme-switch";
import { ApiError } from "@/lib/api";
import { CODE_EXAMPLE, type DeletionStatus } from "@/lib/site-forms";

// The preview shows the real forms of these pages, not copies of them.
/* eslint-disable no-restricted-imports */
import { ContactForm } from "../../../(site)/contact/_components/contact-form";
import { DeletionRequestForm } from "../../../(site)/data-deletion/_components/deletion-request-form";
import { DeletionStatusForm } from "../../../(site)/data-deletion/_components/deletion-status-form";
/* eslint-enable no-restricted-imports */

/** Sends nothing. Write "offline", "many" or "broken" to see what a person sees when sending fails. */
async function pretend(written: string) {
  await new Promise((done) => setTimeout(done, 800));
  if (/offline/i.test(written)) throw new TypeError("Failed to fetch");
  if (/many/i.test(written)) throw new ApiError(429, "error", "");
  if (/broken/i.test(written)) throw new ApiError(500, "error", "");
}

export function FormsPreview() {
  return (
    <main className="min-h-dvh bg-site text-site-body leading-normal text-ink">
      <div className="mx-auto grid max-w-site-page gap-14 px-site-gutter py-10">
        <header className="flex items-center gap-4">
          <h1 className="mr-auto text-site-part font-semibold">Forms</h1>
          <LanguageMenu />
          <DarkSwitch />
        </header>
        <ContactForm onSubmit={(request) => pretend(request.message)} />
        <div className="grid max-w-site-legal gap-14">
          <DeletionRequestForm
            onSubmit={async (request) => {
              await pretend(request.which);
              return CODE_EXAMPLE;
            }}
          />
          <div>
            {/* Write "received", "working", "done" or "refused"; anything else is a code we do not know. */}
            <DeletionStatusForm
              onCheck={async (code) => {
                await pretend(code);
                const status = code.toLowerCase();
                return ["received", "working", "done", "refused"].includes(status) ? (status as DeletionStatus) : "unknown";
              }}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
