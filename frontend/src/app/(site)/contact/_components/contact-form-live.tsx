"use client";

import { useLocale } from "next-intl";
import dynamic from "next/dynamic";

import type { Locale } from "@/lib/locale";
import { sendContactRequest } from "@/lib/site-requests";

/** Fetched only when it is shown: while the form is off, nobody downloads it (about 43 KB). */
const ContactForm = dynamic(() => import("./contact-form").then((m) => m.ContactForm));

/** The form on the real page. A page on the server cannot hand over a function, so the two meet here. */
export function ContactFormLive() {
  const locale = useLocale() as Locale;
  return <ContactForm onSubmit={(request) => sendContactRequest(request, locale)} />;
}
