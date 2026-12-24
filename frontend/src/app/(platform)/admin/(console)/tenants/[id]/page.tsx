import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { TenantDetailView } from "./tenant-detail";

export const metadata = { title: "Business · Admin" };

export default function TenantPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <TenantDetailView />
    </Suspense>
  );
}
