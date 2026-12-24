import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { Thread } from "./thread";

export const metadata = { title: "Chat" };

export default function ConversationPage() {
  return (
    <Suspense fallback={<section className="flex-1"><Spinner /></section>}>
      <Thread />
    </Suspense>
  );
}
