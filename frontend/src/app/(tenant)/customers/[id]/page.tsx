import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { CustomerProfile } from "./customer-360";

export const metadata = { title: "Customer" };

export default function CustomerPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <CustomerProfile />
    </Suspense>
  );
}
