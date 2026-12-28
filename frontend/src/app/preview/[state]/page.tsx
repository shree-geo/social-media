import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IntlScope } from "@/components/intl-scope";

import { BlockedPreview } from "./_components/blocked-preview";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

const BLOCKED = { paused: "SUSPENDED", cancelled: "CANCELLED", inactive: "NONE" } as const;

export const instant = false;
export const generateStaticParams = () => [...Object.keys(BLOCKED), "error"].map((state) => ({ state }));

/** Message pages that are hard to reach by hand: /preview/paused, cancelled, inactive, error. Not there in production. */
export default async function PreviewState({ params }: PageProps<"/preview/[state]">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { state } = await params;
  if (state === "error") throw new Error("Preview of the error page");
  if (!(state in BLOCKED)) notFound();
  return (
    <IntlScope only={["Site", "Common"]}>
      <BlockedPreview status={BLOCKED[state as keyof typeof BLOCKED]} />
    </IntlScope>
  );
}
