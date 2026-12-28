import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { TenantDetailView } from "./tenant-detail";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("business_admin");

export default function TenantPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <TenantDetailView />
    </Suspense>
  );
}
