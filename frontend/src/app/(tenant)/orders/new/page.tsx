import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { OrderForm } from "./order-form";

export const metadata = { title: "New order" };

export default function NewOrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderForm />
    </Suspense>
  );
}
