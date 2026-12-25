import { Suspense } from "react";

import { Spinner } from "@/components/atoms/spinner";

import { OrderForm } from "./order-form";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("new_order");

export default function NewOrderPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <OrderForm />
    </Suspense>
  );
}
