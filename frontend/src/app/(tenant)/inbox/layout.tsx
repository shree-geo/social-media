import { Suspense, type ReactNode } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { ConversationList } from "./conversation-list";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("inbox");

export default function InboxLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[calc(100dvh-4rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-0 md:h-dvh">
      <Suspense fallback={<Spinner />}>
        <ConversationList />
      </Suspense>
      {children}
    </div>
  );
}
