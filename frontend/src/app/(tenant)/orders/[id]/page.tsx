import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { OrderDetail } from "./order-detail";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("order");

export default function OrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderDetail />
    </Suspense>
  );
}
