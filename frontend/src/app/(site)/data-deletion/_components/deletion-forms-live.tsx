"use client";

import { useLocale } from "next-intl";
import dynamic from "next/dynamic";

import type { Locale } from "@/lib/locale";
import { checkDeletionRequest, sendDeletionRequest } from "@/lib/site-requests";

/** Fetched only when they are shown: while the forms are off, nobody downloads them (about 43 KB). */
const DeletionRequestForm = dynamic(() => import("./deletion-request-form").then((m) => m.DeletionRequestForm));
const DeletionStatusForm = dynamic(() => import("./deletion-status-form").then((m) => m.DeletionStatusForm));

/** The two forms on the real page. A page on the server cannot hand over a function, so they meet here. */
export function DeletionRequestLive() {
  const locale = useLocale() as Locale;
  return <DeletionRequestForm onSubmit={(request) => sendDeletionRequest(request, locale)} />;
}

export function DeletionStatusLive() {
  return <DeletionStatusForm onCheck={checkDeletionRequest} />;
}
