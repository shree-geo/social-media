import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { OrderDetail } from "./order-detail";

export const metadata = { title: "Order" };

export default function OrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderDetail />
    </Suspense>
  );
}
