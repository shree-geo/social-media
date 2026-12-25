import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { LeadsView } from "./leads-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("leads");

export default function LeadsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <LeadsView />
    </Suspense>
  );
}
