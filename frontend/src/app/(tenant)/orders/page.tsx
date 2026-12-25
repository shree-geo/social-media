import { OrdersView } from "./orders-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("orders");

export default function OrdersPage() {
  return <OrdersView />;
}
