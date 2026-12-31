import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IntlScope } from "@/components/intl-scope";

import { FormsPreview } from "./_components/forms-preview";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

/** The website forms that are still switched off, with pretend sending. Not there in production. */
export default function PreviewForms() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <IntlScope only={["Site", "Common"]}>
      <FormsPreview />
    </IntlScope>
  );
}
