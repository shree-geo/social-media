import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { LeadDetail } from "./lead-detail";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("lead");

export default function LeadPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <LeadDetail />
    </Suspense>
  );
}
