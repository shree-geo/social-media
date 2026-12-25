import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { Thread } from "./thread";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("chat");

export default function ConversationPage() {
  return (
    <Suspense fallback={<section className="flex-1"><Spinner /></section>}>
      <Thread />
    </Suspense>
  );
}
