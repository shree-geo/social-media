import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { CustomerProfile } from "./customer-360";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("customer");

export default function CustomerPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <CustomerProfile />
    </Suspense>
  );
}
